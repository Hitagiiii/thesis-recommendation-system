"""
Run the Chapter III Arena campaign against the live Re:Search app.

The study's protocol is 36 tagged Arena battles: for each of the six
largest MSC2020 subject classes, one free-text query and one seed paper,
each at top-k 5, 10 and 15. This script:

1. chooses a seed paper per class from the live database (the paper
   with the most resolved local references, so the seed battle can be
   judged automatically);
2. runs every missing battle through the running API with a
   ``campaign-*`` label, the class and the top-k;
3. writes the manifest, the campaign rows, the Arena stats, the judged
   seed-battle quality and a Markdown research memo under
   ``docs/research-data/arena-campaign-<id>/``;
4. optionally runs a Tournament and/or a Lab sweep and appends their
   results to the same bundle.

The script is idempotent: a label that already exists is skipped, so a
partial run can be resumed without duplicating a battle. It never
resets the battle history; the campaign is isolated by its label
prefix, and the memo states that development runs are excluded by that
prefix.

Example:

    .venv/bin/python scripts/run_arena_campaign.py \
        --campaign-id campaign-20261208 \
        --tournament --sweep

Use ``--dry-run`` first to print the plan and seed selection.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests
from sqlalchemy import func

REPO_ROOT = Path(__file__).resolve().parent.parent

if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from app.database import SessionLocal
from app.models.models import Paper, PaperCitation
from app.services.evaluation.corpus_state import corpus_snapshot
from app.services.recommendation.pipeline_config import PIPELINE_NAMES

DEFAULT_API = "http://127.0.0.1:8000"
DEFAULT_CAMPAIGN = "campaign-20261208"
TOP_KS = (5, 10, 15)

# The six classes are the ones named in Chapter III. The free-text
# queries are researcher-selected representatives of each class; the
# seed paper is chosen by the script below and recorded in the
# manifest before any run happens.
CLASSES = [
    {
        "id": "msc90",
        "label": "Operations research, mathematical programming (MSC 90)",
        "query": "influencer marketing advertising disclosure brand loyalty",
        "seed_id": 145,
    },
    {
        "id": "msc91",
        "label": "Game theory, economics, finance, and other social and behavioral sciences (MSC 91)",
        "query": "consumer purchase intention brand experience social networks",
        "seed_id": 130,
    },
    {
        "id": "msc62",
        "label": "Statistics (MSC 62)",
        "query": "structural equation modeling partial least squares discriminant validity",
        "seed_id": 205,
    },
    {
        "id": "msc68",
        "label": "Computer science (MSC 68)",
        "query": "deep learning neural networks information retrieval",
        "seed_id": 180,
    },
    {
        "id": "msc15",
        "label": "Linear and multilinear algebra; matrix theory (MSC 15)",
        "query": "low-rank matrix completion eigenvalues",
        "seed_id": 27,
    },
    {
        "id": "msc05",
        "label": "Combinatorics (MSC 05)",
        "query": "graph coloring hamiltonian cycles",
        "seed_id": 5,
    },
]


def choose_seed(
    db,
    label: str,
    seed_id: int | None = None,
) -> dict[str, Any]:
    """The class's selected seed, or its best-connected paper.

    The six seeds below are the researchers' class representatives,
    fixed before data collection. When no ``seed_id`` is supplied the
    script falls back to the class's paper with the most resolved
    local references.
    """

    query = (
        db.query(
            Paper.id,
            Paper.title,
            Paper.publication_year,
            Paper.citation_count,
            func.count(PaperCitation.id).label("n_refs"),
        )
        .join(PaperCitation, PaperCitation.paper_id == Paper.id)
        .filter(Paper.subject_category.startswith(label))
        .filter(Paper.is_valid_for_recommendation.is_(True))
        .filter(PaperCitation.direction == "cites")
        .filter(PaperCitation.matched_paper_id.isnot(None))
    )

    if seed_id is not None:
        query = query.filter(Paper.id == seed_id)

    row = (
        query.group_by(Paper.id)
        .order_by(
            func.count(PaperCitation.id).desc(),
            Paper.citation_count.desc(),
            Paper.id.asc(),
        )
        .first()
    )

    if row is None:
        raise RuntimeError(
            f"No seed paper with resolved references in {label!r}."
        )

    return {
        "id": int(row.id),
        "title": row.title,
        "year": row.publication_year,
        "citation_count": row.citation_count,
        "resolved_refs": int(row.n_refs),
    }


def api_json(
    session: requests.Session,
    method: str,
    url: str,
    **kwargs,
) -> Any:
    response = session.request(method, url, timeout=kwargs.pop("timeout", 180), **kwargs)
    response.raise_for_status()
    return response.json()


def existing_labels(session: requests.Session, api: str, prefix: str) -> set[str]:
    payload = api_json(
        session,
        "GET",
        f"{api}/api/evaluation/battles",
        params={"page": 1, "page_size": 100, "label_prefix": prefix},
        timeout=30,
    )
    return {
        run["run_label"]
        for run in payload.get("runs", [])
        if run.get("run_label")
    }


def run_battle(
    session: requests.Session,
    api: str,
    label: str,
    subject_class: str,
    query: str | None,
    seed_paper_id: int | None,
    top_k: int,
) -> dict[str, Any]:
    body = {
        "query": query,
        "seed_paper_id": seed_paper_id,
        "top_k": top_k,
        "record_battle": True,
        "run_label": label,
        "subject_class": subject_class,
        "mmr_lambda": None,
        "mmr_pool": 50,
    }

    last_error: Exception | None = None

    for attempt in range(2):
        try:
            return api_json(
                session,
                "POST",
                f"{api}/api/recommendations/compare",
                json=body,
                timeout=240,
            )
        except Exception as error:  # noqa: BLE001 - retry once, then report
            last_error = error
            if attempt == 0:
                time.sleep(2)

    raise RuntimeError(f"{label}: {last_error}")


def run_tournament(
    session: requests.Session,
    api: str,
    campaign: str,
    n_queries: int,
) -> dict[str, Any] | None:
    """Reuse or start the campaign's six-pipeline tournament and wait.

    Reruns are idempotent: the campaign's tournament label is looked up
    first, so a script that was interrupted while a durable tournament
    was still running can simply attach to it instead of starting a
    second one.
    """

    label = f"{campaign}-tournament"
    history = api_json(
        session,
        "GET",
        f"{api}/api/evaluation/tournament/history",
        params={"page": 1, "page_size": 50},
        timeout=60,
    )
    existing = next(
        (run for run in history.get("runs", []) if run.get("label") == label),
        None,
    )

    if existing is None:
        started = api_json(
            session,
            "POST",
            f"{api}/api/evaluation/tournament/start",
            json={
                "pipelines": list(PIPELINE_NAMES),
                "top_k": 10,
                "n_queries": n_queries,
                "min_refs": 3,
                "primary_metric": "ndcg",
                "seed": 1,
                "label": label,
            },
            timeout=60,
        )
        run_id = started["run_id"]
        status = started.get("status", "running")
    else:
        run_id = existing["id"]
        status = existing.get("status", "done")
        print(f"  tournament #{run_id}: existing run ({status})")

        if status in {"interrupted", "error"}:
            started = api_json(
                session,
                "POST",
                f"{api}/api/evaluation/tournament/{run_id}/resume",
                timeout=60,
            )
            status = started.get("status", "running")

        if status == "done":
            return api_json(
                session,
                "GET",
                f"{api}/api/evaluation/tournament/{run_id}",
                timeout=120,
            )

    print(
        f"  tournament #{run_id}: waiting for the verdict "
        f"({n_queries} queries)…"
    )

    while True:
        time.sleep(5)
        try:
            status_payload = api_json(
                session,
                "GET",
                f"{api}/api/evaluation/tournament/{run_id}/status",
                timeout=60,
            )
        except requests.RequestException:
            # A dev reload can reset the status connection. The
            # tournament is durable; just reconnect.
            continue

        print(
            f"    {status_payload.get('done', 0)}/"
            f"{status_payload.get('total', n_queries)} queries · "
            f"{status_payload.get('status')}"
        )
        if status_payload.get("status") == "done":
            return api_json(
                session,
                "GET",
                f"{api}/api/evaluation/tournament/{run_id}",
                timeout=120,
            )
        if status_payload.get("status") in {"error", "interrupted"}:
            return None


def run_sweep(
    session: requests.Session,
    api: str,
    n_queries: int,
    step: int,
) -> dict[str, Any] | None:
    """Consume the Lab sweep stream and return its final result."""

    body = {
        "n_queries": n_queries,
        "k": 10,
        "step": step,
        "min_refs": 3,
        "seed": 1,
    }

    with session.post(
        f"{api}/api/evaluation/recipe-sweep",
        json=body,
        stream=True,
        timeout=(30, 900),
    ) as response:
        response.raise_for_status()
        for line in response.iter_lines(decode_unicode=True):
            if not line:
                continue
            event = json.loads(line)
            if event.get("event") == "error":
                raise RuntimeError(event.get("detail", "The sweep failed."))
            if event.get("event") == "progress":
                print(
                    f"    sweep {event.get('done')}/{event.get('total')} queries",
                    end="\r",
                )
            if event.get("event") == "done":
                print()
                return event["result"]

    return None


def write_memo(
    out_dir: Path,
    campaign: str,
    manifest: dict[str, Any],
    rows: list[dict[str, Any]],
    stats: dict[str, Any] | None,
    judged: dict[str, Any] | None,
    tournament: dict[str, Any] | None,
    sweep: dict[str, Any] | None,
) -> None:
    lines: list[str] = []
    lines.append(f"# Arena campaign {campaign}")
    lines.append("")
    lines.append(
        "Generated by `scripts/run_arena_campaign.py` from the live "
        "Re:Search app."
    )
    lines.append("")
    lines.append("## Corpus")
    lines.append("")
    lines.append(
        f"- Valid papers: **{manifest['corpus']['corpus_size']}**"
    )
    lines.append(
        f"- Corpus version: `{manifest['corpus']['corpus_version']}`"
    )
    lines.append(
        f"- Started: {manifest['started_at']}"
    )
    lines.append("")
    lines.append("## Protocol")
    lines.append("")
    lines.append(
        "36 tagged Arena battles: six MSC2020 classes × one free-text "
        "query and one seed paper × top-k 5, 10 and 15."
    )
    lines.append("")
    lines.append(
        "| Class | Free-text query | Seed paper | Seed refs |"
    )
    lines.append("|---|---|---|---:|")
    for course in manifest["classes"]:
        seed = course["seed"]
        lines.append(
            f"| {course['label']} | {course['query']} | "
            f"#{seed['id']} · {seed['title']} | {seed['resolved_refs']} |"
        )
    lines.append("")
    lines.append("## Arena coverage")
    lines.append("")
    lines.append(
        f"{len(rows)} campaign runs recorded. Development runs are "
        f"excluded by the `{campaign}` label prefix."
    )
    lines.append("")
    lines.append(
        "| Class | Text 5 | Text 10 | Text 15 | Seed 5 | Seed 10 | Seed 15 |"
    )
    lines.append("|---|---:|---:|---:|---:|---:|---:|")

    counts: dict[tuple[str, str, int], int] = {}
    for row in rows:
        key = (row["subject_class"], row["query_kind"], int(row["top_k"]))
        counts[key] = counts.get(key, 0) + 1

    for course in manifest["classes"]:
        cells = []
        for kind in ("text", "seed"):
            for top_k in TOP_KS:
                cells.append(str(counts.get((course["label"], kind, top_k), 0)))
        lines.append(
            f"| {course['label']} | " + " | ".join(cells) + " |"
        )
    lines.append("")

    if stats:
        lines.append("## Consensus win shares")
        lines.append("")
        lines.append(
            "These are independence-weighted consensus wins, not quality "
            "judgments. A win means the pipeline was closest to the other "
            "pipelines on that run."
        )
        lines.append("")
        lines.append("| Pipeline | Wins | Battles | Share |")
        lines.append("|---|---:|---:|---:|")
        for row in stats.get("overall", []):
            lines.append(
                f"| {row['pipeline_id']} | {row['wins']} | "
                f"{row['battles']} | {row['win_share']:.3f} |"
            )
        lines.append("")

        for group_key, title in (
            ("by_query_kind", "By query kind"),
            ("by_subject_class", "By subject class"),
        ):
            groups = stats.get(group_key) or []
            if not groups:
                continue
            lines.append(f"### {title}")
            lines.append("")
            for group in groups:
                label = group.get("query_kind") or group.get("subject_class")
                lines.append(
                    f"**{label}** ({group.get('total_runs')} runs)"
                )
                lines.append("")
                lines.append("| Pipeline | Wins | Battles | Share |")
                lines.append("|---|---:|---:|---:|")
                for row in group.get("overall", []):
                    lines.append(
                        f"| {row['pipeline_id']} | {row['wins']} | "
                        f"{row['battles']} | {row['win_share']:.3f} |"
                    )
                lines.append("")

    if judged:
        lines.append("## Judged seed battles")
        lines.append("")
        lines.append(
            f"**{judged.get('n_judged', 0)} judged battles**; "
            f"{judged.get('n_skipped_nothing_relevant', 0)} skipped for no "
            "relevant reference. The verdict is `"
            f"{(judged.get('verdict') or {}).get('outcome', 'none')}`."
        )
        lines.append("")
        if judged.get("pipelines"):
            lines.append(
                "| Pipeline | Mean nDCG | 95% CI | Hit rate |"
            )
            lines.append("|---|---:|---|---:|")
            for row in judged["pipelines"]:
                lines.append(
                    f"| {row['pipeline']} | {row['mean']:.3f} | "
                    f"{row['lo']:.3f}–{row['hi']:.3f} | "
                    f"{row['hit_rate']:.3f} |"
                )
            lines.append("")
        if judged.get("verdict"):
            lines.append(
                f"Reason: {judged['verdict'].get('reason', '—')}"
            )
            lines.append("")

    if tournament:
        lines.append("## Tournament quality test")
        lines.append("")
        verdict = tournament.get("verdict", {})
        lines.append(
            f"- Outcome: **{verdict.get('outcome', '—')}**"
        )
        lines.append(
            f"- Run: #{tournament.get('run_id') or '—'} · "
            f"{tournament.get('label') or 'unlabelled'}"
        )
        lines.append(
            f"- Winner: `{verdict.get('winner') or 'none'}`"
        )
        lines.append(
            f"- Queries: {tournament.get('n_queries')} · "
            f"metric: {tournament.get('primary_metric_name')}@"
            f"{tournament.get('top_k')} · seed: {tournament.get('seed')}"
        )
        lines.append(
            f"- Reason: {verdict.get('reason', '—')}"
        )
        omnibus = verdict.get("omnibus")
        if omnibus:
            lines.append(
                f"- Omnibus: Friedman χ²({omnibus.get('df')}) = "
                f"{omnibus.get('statistic', 0):.2f}, "
                f"p = {omnibus.get('p_value', 1):.3g}"
            )
        lines.append("")
        ranking = verdict.get("ranking") or []
        if ranking:
            lines.append("| Pipeline | Mean | 95% CI |")
            lines.append("|---|---:|---|")
            for row in ranking:
                lines.append(
                    f"| {row['pipeline']} | {row['mean']:.3f} | "
                    f"{row['lo']:.3f}–{row['hi']:.3f} |"
                )
            lines.append("")

        significant = [
            pair for pair in verdict.get("pairwise", [])
            if pair.get("significant")
        ]
        lines.append("### Significant pairwise differences")
        lines.append("")
        if significant:
            lines.append("| A | B | Mean difference | Adjusted p | Effect |")
            lines.append("|---|---|---:|---:|---|")
            for pair in significant:
                lines.append(
                    f"| {pair.get('a')} | {pair.get('b')} | "
                    f"{pair.get('mean_diff', 0):+.3f} | "
                    f"{pair.get('p_adjusted', 1):.4f} | "
                    f"{pair.get('effect_label', '—')} |"
                )
        else:
            lines.append("No pairwise comparison cleared the adjusted test.")
        lines.append("")

    if sweep:
        lines.append("## Lab blend sweep")
        lines.append("")
        lines.append(
            f"- Queries: {sweep.get('n_queries')} · "
            f"metric: {sweep.get('metric')} · "
            f"step: {sweep.get('step')}"
        )
        top = sweep.get("top") or []
        lines.append(
            "- Best grid blends: "
            + ", ".join(
                f"`{cell.get('weights')}` {cell.get('mean', 0):.3f}"
                for cell in top[:3]
            )
        )
        lines.append("")
        if top:
            lines.append("| Blend | Mean |")
            lines.append("|---|---:|")
            for cell in top[:5]:
                lines.append(
                    f"| `{cell.get('weights')}` | {cell.get('mean', 0):.4f} |"
                )
            lines.append("")

        preset_means = sweep.get("preset_means") or {}
        if preset_means:
            lines.append("Preset means on all sweep queries: " + ", ".join(
                f"{key} {value:.4f}"
                for key, value in sorted(
                    preset_means.items(), key=lambda item: -item[1]
                )
            ))
            lines.append("")

        heldout = sweep.get("heldout")
        if heldout:
            chosen = heldout.get("chosen") or {}
            confirm = heldout.get("chosen_confirm") or {}
            lines.append(
                f"Held-out check: `{chosen}` selected on "
                f"{heldout.get('n_select')} queries, confirmed on "
                f"{heldout.get('n_confirm')} queries at "
                f"{confirm.get('mean', 0):.3f} "
                f"[{confirm.get('lo', 0):.3f}–{confirm.get('hi', 0):.3f}]."
            )
            lines.append("")
            comparisons = heldout.get("comparisons") or []
            clear = [
                row for row in comparisons
                if row.get("clear") and not row.get("worse")
            ]
            if clear:
                lines.append("Clear held-out wins over: " + ", ".join(
                    f"{row.get('preset')} "
                    f"({row.get('mean_diff', 0):+.3f})"
                    for row in clear
                ))
                lines.append("")

        lines.append(
            "The sweep is exploratory: the grid is scored on the same "
            "queries it is ranked on, so its best blend is optimistic. "
            "The held-out check is the defensible finding."
        )
        lines.append("")

    lines.append("## Caveats")
    lines.append("")
    lines.append(
        "- Arena consensus is agreement among pipelines, not relevance."
    )
    lines.append(
        "- Seed battles are judged against the seed paper's resolved "
        "references; text battles have no ground truth."
    )
    lines.append(
        "- The tournament is the stronger quality test because it scores "
        "every pipeline on many leave-one-out citation queries."
    )
    lines.append(
        "- The campaign labels isolate these runs from development "
        "walkthroughs; the history table itself is not reset."
    )
    lines.append("")

    (out_dir / "research-memo.md").write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api", default=DEFAULT_API)
    parser.add_argument("--campaign-id", default=DEFAULT_CAMPAIGN)
    parser.add_argument(
        "--output",
        default=None,
        help="Bundle directory (default: docs/research-data/arena-campaign-<id>)",
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument(
        "--memo-only",
        action="store_true",
        help="Rewrite research-memo.md from files already in the bundle.",
    )
    parser.add_argument("--tournament", action="store_true")
    parser.add_argument("--sweep", action="store_true")
    parser.add_argument("--tournament-queries", type=int, default=126)
    parser.add_argument("--sweep-queries", type=int, default=100)
    parser.add_argument("--sweep-step", type=int, default=10)
    args = parser.parse_args()

    campaign = args.campaign_id.strip()
    if not campaign.startswith("campaign-"):
        parser.error("--campaign-id must start with 'campaign-'.")

    if args.sweep and not 4 <= args.sweep_queries <= 100:
        parser.error("--sweep-queries must be between 4 and 100.")
    if args.sweep and args.sweep_step not in {5, 10, 20, 25}:
        parser.error("--sweep-step must be one of 5, 10, 20 or 25.")

    out_dir = (
        Path(args.output)
        if args.output
        else REPO_ROOT / "docs" / "research-data" / campaign
    )
    out_dir.mkdir(parents=True, exist_ok=True)

    if args.memo_only:
        def load(name: str) -> Any:
            path = out_dir / name
            return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None

        manifest = load("manifest.json")
        rows = load("runs.json") or []
        if manifest is None:
            parser.error("manifest.json is missing from the bundle.")

        write_memo(
            out_dir,
            campaign,
            manifest,
            rows,
            load("arena-stats.json"),
            load("arena-judged.json"),
            load("tournament.json"),
            load("sweep.json"),
        )
        print(f"Memo rewritten: {out_dir / 'research-memo.md'}")
        return 0

    with SessionLocal() as db:
        corpus = corpus_snapshot(db)
        seeds = {
            course["id"]: choose_seed(
                db,
                course["label"],
                course.get("seed_id"),
            )
            for course in CLASSES
        }

    manifest = {
        "campaign": campaign,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "api": args.api,
        "corpus": corpus,
        "top_ks": list(TOP_KS),
        "classes": [
            {
                **course,
                "seed": seeds[course["id"]],
            }
            for course in CLASSES
        ],
        "tournament": args.tournament,
        "sweep": args.sweep,
    }
    (out_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print(f"Corpus: {corpus['corpus_size']} valid papers ({corpus['corpus_version']})")
    for course in manifest["classes"]:
        seed = course["seed"]
        print(
            f"  {course['id']}: seed #{seed['id']} "
            f"({seed['resolved_refs']} refs) · {seed['title'][:80]}"
        )

    if args.dry_run:
        print(f"Dry run: manifest written to {out_dir / 'manifest.json'}")
        return 0

    session = requests.Session()
    session.headers.update({"User-Agent": "ReSearch-Arena-Campaign/1.0"})

    try:
        api_json(session, "GET", f"{args.api}/api/papers/stats", timeout=30)
    except Exception as error:  # noqa: BLE001
        print(f"The app is not answering at {args.api}: {error}", file=sys.stderr)
        return 2

    existing = existing_labels(session, args.api, campaign)
    rows: list[dict[str, Any]] = []
    planned = 0

    for course in manifest["classes"]:
        seed = course["seed"]
        for kind in ("text", "seed"):
            for top_k in TOP_KS:
                label = f"{campaign}-{course['id']}-{kind}-{top_k}"
                planned += 1
                if label in existing:
                    print(f"[skip] {label}")
                    continue

                print(f"[run ] {label}")
                response = run_battle(
                    session,
                    args.api,
                    label,
                    course["label"],
                    course["query"] if kind == "text" else None,
                    seed["id"] if kind == "seed" else None,
                    top_k,
                )

                winner = response.get("winner") or {}
                print(
                    f"        winner {winner.get('pipeline_id', '—')} "
                    f"{float(winner.get('value') or 0):.3f}"
                )

                row = {
                    "label": label,
                    "subject_class": course["label"],
                    "query_kind": kind,
                    "top_k": top_k,
                    "query": course["query"] if kind == "text" else None,
                    "seed_paper_id": seed["id"] if kind == "seed" else None,
                    "winner_pipeline_id": winner.get("pipeline_id"),
                    "winner_value": winner.get("value"),
                    "margin": winner.get("margin"),
                    "decisive": winner.get("decisive"),
                    "avg_consensus_rank": winner.get("avg_consensus_rank"),
                    "judged": bool(response.get("judgement")),
                    "judgement": response.get("judgement"),
                    "battle_id": response.get("battle_id"),
                }
                rows.append(row)

                response_dir = out_dir / "responses"
                response_dir.mkdir(exist_ok=True)
                (response_dir / f"{label}.json").write_text(
                    json.dumps(response, indent=2, ensure_ascii=False),
                    encoding="utf-8",
                )

    # Pull the server-side history for the exact campaign, so rows that
    # were already present (a resumed run) are included in the export.
    history = api_json(
        session,
        "GET",
        f"{args.api}/api/evaluation/battles",
        params={"page": 1, "page_size": 100, "label_prefix": campaign},
        timeout=60,
    )
    history_rows = history.get("runs", [])

    stats = None
    judged = None
    try:
        stats = api_json(
            session,
            "GET",
            f"{args.api}/api/evaluation/battles/stats",
            params={"label_prefix": campaign},
            timeout=60,
        )
        (out_dir / "arena-stats.json").write_text(
            json.dumps(stats, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
    except Exception as error:  # noqa: BLE001
        print(f"Could not fetch campaign stats: {error}", file=sys.stderr)

    try:
        judged = api_json(
            session,
            "GET",
            f"{args.api}/api/evaluation/battles/judged",
            params={"label_prefix": campaign},
            timeout=60,
        )
        (out_dir / "arena-judged.json").write_text(
            json.dumps(judged, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
    except Exception as error:  # noqa: BLE001
        print(f"Could not fetch judged battles: {error}", file=sys.stderr)

    tournament = None
    if args.tournament:
        print("Tournament: starting a six-pipeline nDCG run…")
        try:
            tournament = run_tournament(
                session,
                args.api,
                campaign,
                args.tournament_queries,
            )
        except Exception as error:  # noqa: BLE001
            print(f"Tournament failed: {error}", file=sys.stderr)
        if tournament:
            (out_dir / "tournament.json").write_text(
                json.dumps(tournament, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )

    sweep = None
    if args.sweep:
        print("Sweep: running the Lab blend grid…")
        try:
            sweep = run_sweep(
                session,
                args.api,
                args.sweep_queries,
                args.sweep_step,
            )
        except Exception as error:  # noqa: BLE001
            print(f"Sweep failed: {error}", file=sys.stderr)
        if sweep:
            (out_dir / "sweep.json").write_text(
                json.dumps(sweep, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )

    # A spreadsheet row per recorded run, from the server's own record.
    csv_path = out_dir / "runs.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(
            [
                "label",
                "subject_class",
                "query_kind",
                "top_k",
                "query",
                "seed_paper_id",
                "winner_pipeline_id",
                "winner_value",
                "margin",
                "decisive",
                "avg_consensus_rank",
                "corpus_size",
                "corpus_version",
                "created_at",
            ]
        )
        for row in history_rows:
            writer.writerow(
                [
                    row.get("run_label"),
                    row.get("subject_class"),
                    row.get("query_kind"),
                    row.get("top_k"),
                    row.get("query"),
                    row.get("seed_paper_id"),
                    row.get("winner_pipeline_id"),
                    row.get("winner_value"),
                    row.get("margin"),
                    row.get("decisive"),
                    row.get("avg_consensus_rank"),
                    row.get("corpus_size"),
                    row.get("corpus_version"),
                    row.get("created_at"),
                ]
            )

    (out_dir / "runs.json").write_text(
        json.dumps(history_rows, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    write_memo(
        out_dir,
        campaign,
        manifest,
        history_rows,
        stats,
        judged,
        tournament,
        sweep,
    )

    print("")
    print(f"Bundle: {out_dir}")
    print(f"  {len(history_rows)}/{planned} campaign runs recorded")
    print(f"  memo: {out_dir / 'research-memo.md'}")
    if judged:
        print(
            f"  judged seed battles: {judged.get('n_judged', 0)} · "
            f"verdict: {(judged.get('verdict') or {}).get('outcome', 'none')}"
        )
    if tournament:
        print(
            "  tournament: "
            f"{tournament.get('verdict', {}).get('outcome', 'unknown')}"
        )
    if sweep:
        print("  sweep: saved")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
