import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Check,
  Download,
  FlaskConical,
  Info,
  RefreshCw,
  Scale,
  Swords,
  Target,
  Trophy,
} from "lucide-react";

import {
  exportBattleHistory,
  getBattleHistory,
  getBattleStats,
  getJudgedBattles,
  getTournament,
  getTournamentHistory,
  type BattleRun,
  type BattleStats,
  type BattleStatsGroup,
  type BattleWinShare,
  type JudgedBoard,
  type TournamentResult,
  type TournamentRunSummary,
} from "../../api";
import {
  pipelineConfigs,
  pipelineName,
} from "../../data/pipelineConfigs";
import {
  CAMPAIGN_CLASSES,
  CAMPAIGN_PREFIX,
  CAMPAIGN_RUN_COUNT,
  CAMPAIGN_SWEEP,
  CAMPAIGN_TOP_K,
} from "../../data/researchProtocol";
import { Button } from "../../components/ui";
import "./research.css";

const PIPELINE_IDS = pipelineConfigs.map((config) => config.id);

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function fmt(value: number | null | undefined, digits = 3): string {
  return value === null || value === undefined ? "—" : value.toFixed(digits);
}

function displayPipeline(id: string): string {
  const config = pipelineConfigs.find((entry) => entry.id === id);
  return config ? pipelineName(config) : id;
}

function orderedShares(
  rows: BattleWinShare[],
  battles: number
): {
  id: string;
  label: string;
  wins: number;
  battles: number;
  share: number;
}[] {
  const byId = new Map(mergedShares(rows, battles).map((row) => [row.id, row]));

  return PIPELINE_IDS.map((id) => byId.get(id)).filter(
    (row): row is NonNullable<typeof row> => row !== undefined
  );
}

function mdCell(value: string | number | null | undefined): string {
  return String(value ?? "—")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ");
}

function mergedShares(
  rows: BattleWinShare[],
  battles: number
): {
  id: string;
  label: string;
  wins: number;
  battles: number;
  share: number;
}[] {
  const found = new Map(rows.map((row) => [row.pipeline_id, row]));

  return PIPELINE_IDS.map((id) => {
    const row = found.get(id);
    const config = pipelineConfigs.find((entry) => entry.id === id);

    return {
      id,
      label: config ? pipelineName(config) : id,
      wins: row?.wins ?? 0,
      battles: row?.battles ?? battles,
      share: row?.win_share ?? 0,
    };
  }).sort((a, b) => b.share - a.share || b.wins - a.wins);
}

function groupRows(group: BattleStatsGroup): BattleWinShare[] {
  return (group.overall as BattleWinShare[]) ?? [];
}

function groupValue(
  group: BattleStatsGroup,
  key: "query_kind" | "subject_class"
): string {
  return String(group[key] ?? "");
}

function groupTotal(group: BattleStatsGroup): number {
  return Number(group.total_runs ?? 0);
}

function coverageKey(
  className: string,
  kind: string,
  topK: number
): string {
  return `${className}\u0000${kind}\u0000${topK}`;
}

function downloadText(
  filename: string,
  text: string,
  mime = "text/plain;charset=utf-8"
) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function buildMemo({
  stats,
  judged,
  tournament,
  runs,
}: {
  stats: BattleStats | null;
  judged: JudgedBoard | null;
  tournament: TournamentResult | null;
  runs: BattleRun[];
}): string {
  const lines: string[] = [];
  const corpus = runs.find((run) => run.corpus_version) ?? runs[0];
  const counts = new Map<string, number>();

  runs.forEach((run) => {
    if (!run.subject_class || !run.query_kind) return;
    const key = coverageKey(run.subject_class, run.query_kind, run.top_k);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  const filled = CAMPAIGN_CLASSES.flatMap((course) =>
    ["text", "seed"].flatMap((kind) =>
      CAMPAIGN_TOP_K.map((topK) => counts.get(coverageKey(course.label, kind, topK)) ?? 0)
    )
  ).filter((count) => count > 0).length;

  lines.push("# Arena campaign research memo");
  lines.push("");
  lines.push(
    "Generated from the Re:Search app's campaign-tagged Arena runs."
  );
  lines.push("");
  lines.push("## Corpus");
  lines.push("");
  lines.push(`- Corpus size: **${corpus?.corpus_size ?? "—"}**`);
  lines.push(`- Corpus version: \`${corpus?.corpus_version ?? "—"}\``);
  lines.push(`- Campaign prefix: \`${CAMPAIGN_PREFIX}\``);
  lines.push(
    `- Development runs are excluded by the campaign label prefix; the history table itself is not reset.`
  );
  lines.push("");
  lines.push("## Protocol");
  lines.push("");
  lines.push(
    `${CAMPAIGN_RUN_COUNT} tagged battles: six MSC2020 classes × one free-text query and one seed paper × top-k 5, 10 and 15.`
  );
  lines.push("");
  lines.push("| Class | Query | Seed paper |");
  lines.push("|---|---|---|");
  CAMPAIGN_CLASSES.forEach((course) => {
    lines.push(
      `| ${mdCell(course.label)} | ${mdCell(course.query)} | #${course.seedPaperId} · ${mdCell(course.seedTitle)} |`
    );
  });
  lines.push("");
  lines.push("## Coverage");
  lines.push("");
  lines.push(`Filled **${filled}/${CAMPAIGN_RUN_COUNT}** campaign cells.`);
  lines.push("");
  lines.push(
    "| Class | Text 5 | Text 10 | Text 15 | Seed 5 | Seed 10 | Seed 15 |"
  );
  lines.push("|---|---:|---:|---:|---:|---:|---:|");
  CAMPAIGN_CLASSES.forEach((course) => {
    const cells = ["text", "seed"].flatMap((kind) =>
      CAMPAIGN_TOP_K.map(
        (topK) => counts.get(coverageKey(course.label, kind, topK)) ?? 0
      )
    );
    lines.push(`| ${mdCell(course.label)} | ${cells.join(" | ")} |`);
  });
  lines.push("");

  if (stats) {
    lines.push("## Arena consensus win shares");
    lines.push("");
    lines.push(
      "Independence-weighted consensus is agreement among pipelines, not relevance. These shares are descriptive."
    );
    lines.push("");
    lines.push("| Pipeline | Wins | Battles | Share |");
    lines.push("|---|---:|---:|---:|");
    mergedShares(stats.overall, stats.total_runs).forEach((row) => {
      lines.push(
        `| ${mdCell(row.label)} | ${row.wins} | ${row.battles} | ${pct(row.share)} |`
      );
    });
    lines.push("");

    stats.by_query_kind.forEach((group) => {
      const label = groupValue(group, "query_kind");
      lines.push(`### ${label === "seed" ? "Seed-paper" : "Free-text"} battles`);
      lines.push("");
      lines.push("| Pipeline | Wins | Share |");
      lines.push("|---|---:|---:|");
      mergedShares(groupRows(group), groupTotal(group)).forEach((row) => {
        lines.push(`| ${mdCell(row.label)} | ${row.wins} | ${pct(row.share)} |`);
      });
      lines.push("");
    });

    lines.push("### By subject class");
    lines.push("");
    lines.push("| Class | Battle winner | Share | Battles |");
    lines.push("|---|---|---:|---:|");
    stats.by_subject_class.forEach((group) => {
      const rows = mergedShares(groupRows(group), groupTotal(group));
      const leader = rows[0];
      lines.push(
        `| ${mdCell(groupValue(group, "subject_class"))} | ${mdCell(leader?.label ?? "—")} | ${
          leader ? pct(leader.share) : "—"
        } | ${groupTotal(group)} |`
      );
    });
    lines.push("");
    lines.push("### Pipeline shares by class");
    lines.push("");
    lines.push(
      "| Class | " + PIPELINE_IDS.map(displayPipeline).join(" | ") + " |"
    );
    lines.push(
      "|---|" + PIPELINE_IDS.map(() => "---:").join("|") + "|"
    );
    stats.by_subject_class.forEach((group) => {
      const rows = orderedShares(groupRows(group), groupTotal(group));
      lines.push(
        `| ${mdCell(groupValue(group, "subject_class"))} | ` +
          rows.map((row) => pct(row.share)).join(" | ") +
          " |"
      );
    });
    lines.push("");
  }

  if (judged) {
    lines.push("## Judged seed battles");
    lines.push("");
    lines.push(
      `**${judged.n_judged} judged battles**; ${judged.n_skipped_nothing_relevant} skipped for no relevant reference.`
    );
    lines.push("");
    if (judged.pipelines.length) {
      lines.push("| Pipeline | Mean nDCG | 95% CI | Hit rate |");
      lines.push("|---|---:|---|---:|");
      judged.pipelines.forEach((row) => {
        lines.push(
          `| ${mdCell(displayPipeline(row.pipeline))} | ${fmt(row.mean)} | ${fmt(row.lo)}–${fmt(
            row.hi
          )} | ${pct(row.hit_rate)} |`
        );
      });
      lines.push("");
    }
    lines.push(
      `- Verdict: \`${judged.verdict?.outcome ?? "none"}\``
    );
    if (judged.verdict?.reason) {
      lines.push(`- Reason: ${judged.verdict.reason}`);
    }
    lines.push("");
  }

  if (tournament) {
    lines.push("## Tournament quality test");
    lines.push("");
    lines.push(`- Outcome: **${tournament.verdict.outcome}**`);
    lines.push(
      `- Run: #${tournament.run_id ?? "—"} · ${
        tournament.label ?? "unlabelled"
      }`
    );
    lines.push(`- Winner: \`${tournament.verdict.winner ?? "none"}\``);
    lines.push(
      `- Queries: ${tournament.n_queries} · ${tournament.primary_metric_name}@${tournament.top_k} · seed ${tournament.seed}`
    );
    lines.push(`- Reason: ${tournament.verdict.reason}`);
    if (tournament.verdict.omnibus) {
      lines.push(
        `- Omnibus: Friedman χ²(${tournament.verdict.omnibus.df}) = ${fmt(
          tournament.verdict.omnibus.statistic,
          2
        )}, p = ${tournament.verdict.omnibus.p_value.toExponential(2)}`
      );
    }
    lines.push("");
    lines.push("| Pipeline | Mean | 95% CI |");
    lines.push("|---|---:|---|");
    tournament.verdict.ranking.forEach((row) => {
      lines.push(
        `| ${mdCell(displayPipeline(row.pipeline))} | ${fmt(row.mean)} | ${fmt(
          row.lo
        )}–${fmt(row.hi)} |`
      );
    });
    lines.push("");

    const significant = tournament.verdict.pairwise.filter(
      (pair) => pair.significant
    );
    lines.push("### Significant pairwise differences");
    lines.push("");
    if (significant.length > 0) {
      lines.push("| A | B | Mean difference | Adjusted p | Effect |");
      lines.push("|---|---|---:|---:|---|");
      significant.forEach((pair) => {
        lines.push(
          `| ${mdCell(displayPipeline(pair.a))} | ${mdCell(
            displayPipeline(pair.b)
          )} | ${pair.mean_diff >= 0 ? "+" : ""}${fmt(
            pair.mean_diff
          )} | ${pair.p_adjusted.toFixed(4)} | ${pair.effect_label ?? "—"} |`
        );
      });
    } else {
      lines.push("No pairwise comparison cleared the adjusted test.");
    }
    lines.push("");
  }

  lines.push("## Lab sweep");
  lines.push("");
  lines.push(
    `- Queries: ${CAMPAIGN_SWEEP.queries} · metric: ${CAMPAIGN_SWEEP.metric}`
  );
  lines.push(
    `- Best grid blend: ${CAMPAIGN_SWEEP.bestBlend} (${CAMPAIGN_SWEEP.bestMean.toFixed(3)}).`
  );
  lines.push(
    `- Held-out check: ${CAMPAIGN_SWEEP.heldoutMean.toFixed(3)} `
      + `[${CAMPAIGN_SWEEP.heldoutLo.toFixed(3)}–${CAMPAIGN_SWEEP.heldoutHi.toFixed(3)}] `
      + `on ${CAMPAIGN_SWEEP.heldoutQueries} queries.`
  );
  lines.push(
    `- Clear held-out wins over: ${CAMPAIGN_SWEEP.clearWins.join(", ")}.`
  );
  lines.push(
    "- The grid best is optimistic because it is chosen on the queries it is scored on; the held-out check is the finding."
  );
  lines.push("");
  lines.push("## Caveats");
  lines.push("");
  lines.push(
    "- Arena consensus is agreement among pipelines, not relevance."
  );
  lines.push(
    "- Seed battles are judged against the seed paper's resolved references; text battles have no ground truth."
  );
  lines.push(
    "- The tournament is the stronger quality test: it scores every pipeline on many leave-one-out citation queries and applies paired tests."
  );
  lines.push(
    "- The Lab sweep's best grid point is optimistic because it is chosen on the same queries it is scored on; a held-out check is the defensible finding."
  );
  lines.push("");

  return lines.join("\n");
}

export default function ResearchPanel({
  onOpenTournament,
}: {
  onOpenTournament: () => void;
}) {
  const [stats, setStats] = useState<BattleStats | null>(null);
  const [runs, setRuns] = useState<BattleRun[]>([]);
  const [judged, setJudged] = useState<JudgedBoard | null>(null);
  const [tournaments, setTournaments] = useState<TournamentRunSummary[]>([]);
  const [tournamentId, setTournamentId] = useState<number | null>(null);
  const [tournament, setTournament] = useState<TournamentResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [exporting, setExporting] = useState<"csv" | "jsonl" | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    Promise.all([
      getBattleStats(CAMPAIGN_PREFIX),
      getBattleHistory(1, 100, CAMPAIGN_PREFIX),
      getJudgedBattles(CAMPAIGN_PREFIX),
      getTournamentHistory(1, 20),
    ])
      .then(([nextStats, history, nextJudged, tournamentHistory]) => {
        if (cancelled) return;

        setStats(nextStats);
        setRuns(history.runs);
        setJudged(nextJudged);
        setTournaments(tournamentHistory.runs);

        const campaignTournament = tournamentHistory.runs.find(
          (run) =>
            run.label?.startsWith(CAMPAIGN_PREFIX) &&
            (run.status === "done" || run.outcome !== "pending")
        );
        const latestDone = tournamentHistory.runs.find(
          (run) => run.status === "done" || run.outcome !== "pending"
        );

        setTournamentId((campaignTournament ?? latestDone)?.id ?? null);
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Could not load the research data."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    let cancelled = false;

    if (tournamentId === null) {
      setTournament(null);
      return;
    }

    getTournament(tournamentId)
      .then((result) => {
        if (!cancelled) setTournament(result);
      })
      .catch(() => {
        if (!cancelled) setTournament(null);
      });

    return () => {
      cancelled = true;
    };
  }, [tournamentId]);

  const coverage = useMemo(() => {
    const counts = new Map<string, number>();

    runs.forEach((run) => {
      if (!run.subject_class || !run.query_kind) return;
      const key = coverageKey(run.subject_class, run.query_kind, run.top_k);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    return counts;
  }, [runs]);

  const coverageCells = useMemo(
    () =>
      CAMPAIGN_CLASSES.flatMap((course) =>
        ["text", "seed"].flatMap((kind) =>
          CAMPAIGN_TOP_K.map((topK) => ({
            course,
            kind,
            topK,
            count: coverage.get(coverageKey(course.label, kind, topK)) ?? 0,
          }))
        )
      ),
    [coverage]
  );

  const filledCells = coverageCells.filter((cell) => cell.count > 0).length;
  const duplicateCells = coverageCells.filter((cell) => cell.count > 1).length;
  const overallRows = mergedShares(stats?.overall ?? [], stats?.total_runs ?? 0);
  const topOverall = overallRows[0];

  function exportBundle(format: "csv" | "jsonl") {
    setExporting(format);
    exportBattleHistory(format, CAMPAIGN_PREFIX)
      .then((payload) => {
        downloadText(
          payload.filename,
          payload.text,
          format === "csv" ? "text/csv;charset=utf-8" : "application/x-ndjson"
        );
      })
      .catch((cause) => {
        setError(
          cause instanceof Error ? cause.message : "The campaign export failed."
        );
      })
      .finally(() => setExporting(null));
  }

  function downloadMemo() {
    downloadText(
      `${CAMPAIGN_PREFIX}-research-memo.md`,
      buildMemo({ stats, judged, tournament, runs }),
      "text/markdown;charset=utf-8"
    );
  }

  return (
    <div className="rs-panel">
      <section className="rs-intro" aria-labelledby="rs-intro-title">
        <div>
          <p className="rs-kicker">Research results</p>
          <h2 id="rs-intro-title">
            Three instruments, three different claims
          </h2>
          <p>
            The Arena campaign measures agreement; the seed battles and the
            Tournament add ground-truth quality; the Lab sweep maps blend
            sensitivity. Keep the claims separate when you write the results.
          </p>
        </div>
        <div className="rs-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setReloadKey((value) => value + 1)}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button type="button" onClick={downloadMemo}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Research memo
          </Button>
        </div>
      </section>

      <div className="rs-instruments">
        <article className="rs-instrument">
          <span className="rs-instrument-icon" aria-hidden="true">
            <Swords className="h-4 w-4" />
          </span>
          <p className="rs-kicker">Arena · campaign</p>
          <h3>Agreement, not quality</h3>
          <p>
            Independence-weighted consensus across the six pipelines. A win
            says a pipeline was closest to the others, not that its list is
            relevant.
          </p>
        </article>
        <article className="rs-instrument">
          <span className="rs-instrument-icon" aria-hidden="true">
            <Scale className="h-4 w-4" />
          </span>
          <p className="rs-kicker">Seed battles / Tournament</p>
          <h3>Quality with ground truth</h3>
          <p>
            Seed battles are judged against the paper's resolved references;
            the Tournament scores many leave-one-out citation queries and
            applies paired tests.
          </p>
        </article>
        <article className="rs-instrument">
          <span className="rs-instrument-icon" aria-hidden="true">
            <FlaskConical className="h-4 w-4" />
          </span>
          <p className="rs-kicker">Lab · sweep</p>
          <h3>Blend sensitivity</h3>
          <p>
            The blend triangle shows where nDCG is highest across signal
            mixes. It is exploratory; the held-out check is the finding.
          </p>
          <div className="rs-sweep-summary">
            <span>
              {CAMPAIGN_SWEEP.queries} queries · {CAMPAIGN_SWEEP.metric}
            </span>
            <strong>{CAMPAIGN_SWEEP.bestBlend}</strong>
            <em>
              grid {CAMPAIGN_SWEEP.bestMean.toFixed(3)} · held-out{" "}
              {CAMPAIGN_SWEEP.heldoutMean.toFixed(3)} [
              {CAMPAIGN_SWEEP.heldoutLo.toFixed(3)}–
              {CAMPAIGN_SWEEP.heldoutHi.toFixed(3)}]
            </em>
          </div>
          <Link to="/lab?tab=sweep" className="rs-inline-link">
            Open the Lab sweep
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </article>
      </div>

      {error && <div className="status-error">{error}</div>}

      <section className="rs-card" aria-labelledby="rs-coverage-title">
        <div className="rs-card-head">
          <div>
            <p className="rs-kicker">Protocol</p>
            <h2 id="rs-coverage-title">Campaign coverage</h2>
            <p>
              Six classes × two query kinds × top-k 5, 10, 15. Cells show how
              many tagged runs exist for that cell.
            </p>
          </div>
          <div className="rs-coverage-summary">
            <strong>
              {filledCells}/{CAMPAIGN_RUN_COUNT}
            </strong>
            <span>cells filled</span>
          </div>
        </div>

        <div
          className="rs-coverage-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={CAMPAIGN_RUN_COUNT}
          aria-valuenow={filledCells}
          aria-label="Campaign coverage"
        >
          <span style={{ width: `${(filledCells / CAMPAIGN_RUN_COUNT) * 100}%` }} />
        </div>

        <div className="rs-table-wrap">
          <table className="rs-table rs-coverage-table">
            <thead>
              <tr>
                <th scope="col">Class</th>
                {["text", "seed"].map((kind) =>
                  CAMPAIGN_TOP_K.map((topK) => (
                    <th scope="col" key={`${kind}-${topK}`}>
                      {kind === "text" ? "Text" : "Seed"} {topK}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {CAMPAIGN_CLASSES.map((course) => (
                <tr key={course.id}>
                  <th scope="row">{course.label}</th>
                  {["text", "seed"].flatMap((kind) =>
                    CAMPAIGN_TOP_K.map((topK) => {
                      const count =
                        coverage.get(coverageKey(course.label, kind, topK)) ?? 0;
                      return (
                        <td key={`${kind}-${topK}`}>
                          <span
                            className="rs-cell"
                            data-filled={count > 0 || undefined}
                            data-duplicate={count > 1 || undefined}
                          >
                            {count > 0 ? count : "—"}
                          </span>
                        </td>
                      );
                    })
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filledCells === CAMPAIGN_RUN_COUNT ? (
          <p className="rs-note rs-note-ok">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            All {CAMPAIGN_RUN_COUNT} campaign cells are represented
            {duplicateCells > 0
              ? `; ${duplicateCells} cell(s) have more than one run.`
              : "."}
          </p>
        ) : (
          <p className="rs-note">
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            {CAMPAIGN_RUN_COUNT - filledCells} cell(s) still need a run. The
            campaign runner is `scripts/run_arena_campaign.py`.
          </p>
        )}

        <details className="rs-protocol">
          <summary>Selected queries and seed papers</summary>
          <div className="rs-table-wrap">
            <table className="rs-table">
              <thead>
                <tr>
                  <th scope="col">Class</th>
                  <th scope="col">Free-text query</th>
                  <th scope="col">Seed paper</th>
                </tr>
              </thead>
              <tbody>
                {CAMPAIGN_CLASSES.map((course) => (
                  <tr key={course.id}>
                    <th scope="row">{course.label}</th>
                    <td>{course.query}</td>
                    <td>
                      #{course.seedPaperId} · {course.seedTitle}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="rs-card" aria-labelledby="rs-arena-title">
        <div className="rs-card-head">
          <div>
            <p className="rs-kicker">Arena campaign</p>
            <h2 id="rs-arena-title">Consensus win shares</h2>
            <p>
              {stats?.total_runs ?? 0} campaign-tagged battles. The campaign
              labels exclude development runs; the history table itself is not
              reset.
            </p>
          </div>
          {topOverall && (
            <div className="rs-leader">
              <span>Most consensus wins</span>
              <strong>{topOverall.label}</strong>
              <em>{pct(topOverall.share)}</em>
            </div>
          )}
        </div>

        <div className="rs-table-wrap">
          <table className="rs-table">
            <thead>
              <tr>
                <th scope="col">Pipeline</th>
                <th scope="col">Wins</th>
                <th scope="col">Battles</th>
                <th scope="col">Share</th>
                <th scope="col">Share bar</th>
              </tr>
            </thead>
            <tbody>
              {mergedShares(stats?.overall ?? [], stats?.total_runs ?? 0).map(
                (row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.label}</th>
                    <td className="rs-num">{row.wins}</td>
                    <td className="rs-num">{row.battles}</td>
                    <td className="rs-num">{pct(row.share)}</td>
                    <td>
                      <span className="rs-bar" aria-hidden="true">
                        <span style={{ width: `${row.share * 100}%` }} />
                      </span>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>

        <div className="rs-split-grid">
          {(stats?.by_query_kind ?? []).map((group) => {
            const label = groupValue(group, "query_kind");
            return (
              <div className="rs-split" key={label}>
                <h3>{label === "seed" ? "Seed-paper battles" : "Free-text battles"}</h3>
                <table className="rs-table">
                  <thead>
                    <tr>
                      <th scope="col">Pipeline</th>
                      <th scope="col">Wins</th>
                      <th scope="col">Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mergedShares(groupRows(group), groupTotal(group)).map(
                      (row) => (
                        <tr key={row.id}>
                          <th scope="row">{row.label}</th>
                          <td className="rs-num">{row.wins}</td>
                          <td className="rs-num">{pct(row.share)}</td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>

        {(stats?.by_subject_class ?? []).length > 0 && (
          <div className="rs-subject-table">
            <h3>Win share by subject class</h3>
            <p>
              Cell values are consensus win shares; rows are the six campaign
              classes. The campaign CSV carries the underlying runs.
            </p>
            <div className="rs-table-wrap">
              <table className="rs-table">
                <thead>
                  <tr>
                    <th scope="col">Class</th>
                    {PIPELINE_IDS.map((id) => (
                      <th scope="col" key={id}>
                        {displayPipeline(id)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(stats?.by_subject_class ?? []).map((group) => {
                    const rows = orderedShares(
                      groupRows(group),
                      groupTotal(group)
                    );
                    const byId = new Map(rows.map((row) => [row.id, row]));

                    return (
                      <tr key={groupValue(group, "subject_class")}>
                        <th scope="row">
                          {groupValue(group, "subject_class")}
                          <em>{groupTotal(group)} runs</em>
                        </th>
                        {PIPELINE_IDS.map((id) => {
                          const row = byId.get(id);
                          return (
                            <td className="rs-num" key={id}>
                              {row ? pct(row.share) : "—"}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="rs-note">
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          A consensus win is not a relevance judgment. The judged seed battles
          and the Tournament are the quality evidence.
        </p>

        <div className="rs-export-row">
          <Button
            type="button"
            variant="secondary"
            onClick={() => exportBundle("csv")}
            disabled={exporting !== null || runs.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting === "csv" ? "Exporting…" : "Campaign CSV"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => exportBundle("jsonl")}
            disabled={exporting !== null || runs.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting === "jsonl" ? "Exporting…" : "Full JSONL"}
          </Button>
        </div>
      </section>

      <div className="rs-two">
        <section className="rs-card" aria-labelledby="rs-judged-title">
          <div className="rs-card-head">
            <div>
              <p className="rs-kicker">Arena seed battles</p>
              <h2 id="rs-judged-title">Judged quality</h2>
              <p>
                Seed battles are scored against the seed paper's resolved
                references, so this is a small ground-truth check inside the
                Arena.
              </p>
            </div>
            {judged?.verdict && (
              <span className="rs-outcome" data-outcome={judged.verdict.outcome}>
                {judged.verdict.outcome}
              </span>
            )}
          </div>

          {judged && judged.n_judged > 0 ? (
            <>
              <p className="rs-meta">
                {judged.n_judged} judged · {judged.n_skipped_nothing_relevant}{" "}
                skipped for no relevant reference · verdict needs{" "}
                {judged.min_for_verdict}
              </p>
              <div className="rs-table-wrap">
                <table className="rs-table">
                  <thead>
                    <tr>
                      <th scope="col">Pipeline</th>
                      <th scope="col">Mean nDCG</th>
                      <th scope="col">95% CI</th>
                      <th scope="col">Hit rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {judged.pipelines.map((row) => (
                      <tr key={row.pipeline}>
                        <th scope="row">{displayPipeline(row.pipeline)}</th>
                        <td className="rs-num">{fmt(row.mean)}</td>
                        <td className="rs-num">
                          {fmt(row.lo)}–{fmt(row.hi)}
                        </td>
                        <td className="rs-num">{pct(row.hit_rate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {judged.verdict?.reason && (
                <p className="rs-note">{judged.verdict.reason}</p>
              )}
            </>
          ) : (
            <p className="rs-empty">
              No judged seed battles in this campaign yet. The campaign
              runner's seed runs are judged automatically.
            </p>
          )}
        </section>

        <section className="rs-card" aria-labelledby="rs-tournament-title">
          <div className="rs-card-head">
            <div>
              <p className="rs-kicker">Tournament</p>
              <h2 id="rs-tournament-title">Quality verdict</h2>
              <p>
                Many leave-one-out citation queries, paired tests, and a
                verdict that is allowed to be a tie.
              </p>
            </div>
            {tournament && (
              <span
                className="rs-outcome"
                data-outcome={tournament.verdict.outcome}
              >
                {tournament.verdict.outcome}
              </span>
            )}
          </div>

          {tournament ? (
            <>
              <div className="rs-tournament-meta">
                <span>
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  {tournament.verdict.winner
                    ? tournament.verdict.winner
                    : "No single winner"}
                </span>
                <span>
                  {tournament.n_queries} queries ·{" "}
                  {tournament.primary_metric_name}@{tournament.top_k}
                </span>
                <span>seed {tournament.seed}</span>
                <span>
                  run #{tournament.run_id ?? "—"} ·{" "}
                  {tournament.label ?? "unlabelled"}
                </span>
              </div>
              <div className="rs-table-wrap">
                <table className="rs-table">
                  <thead>
                    <tr>
                      <th scope="col">Pipeline</th>
                      <th scope="col">Mean</th>
                      <th scope="col">95% CI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tournament.verdict.ranking.map((row) => (
                      <tr key={row.pipeline}>
                        <th scope="row">{displayPipeline(row.pipeline)}</th>
                        <td className="rs-num">{fmt(row.mean)}</td>
                        <td className="rs-num">
                          {fmt(row.lo)}–{fmt(row.hi)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="rs-note">{tournament.verdict.reason}</p>
              {tournament.verdict.omnibus && (
                <p className="rs-meta">
                  Omnibus: Friedman χ²({tournament.verdict.omnibus.df}) ={" "}
                  {fmt(tournament.verdict.omnibus.statistic, 2)}, p ={" "}
                  {tournament.verdict.omnibus.p_value.toExponential(2)}
                </p>
              )}
              {tournament.verdict.pairwise.some((pair) => pair.significant) && (
                <details className="rs-pairwise">
                  <summary>
                    {
                      tournament.verdict.pairwise.filter(
                        (pair) => pair.significant
                      ).length
                    }{" "}
                    significant pairwise differences
                  </summary>
                  <div className="rs-table-wrap">
                    <table className="rs-table">
                      <thead>
                        <tr>
                          <th scope="col">A</th>
                          <th scope="col">B</th>
                          <th scope="col">Diff</th>
                          <th scope="col">p adj.</th>
                          <th scope="col">Effect</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tournament.verdict.pairwise
                          .filter((pair) => pair.significant)
                          .map((pair) => (
                            <tr key={`${pair.a}-${pair.b}`}>
                              <th scope="row">{displayPipeline(pair.a)}</th>
                              <td>{displayPipeline(pair.b)}</td>
                              <td className="rs-num">
                                {pair.mean_diff >= 0 ? "+" : ""}
                                {fmt(pair.mean_diff)}
                              </td>
                              <td className="rs-num">
                                {pair.p_adjusted.toFixed(4)}
                              </td>
                              <td>{pair.effect_label ?? "—"}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
              <button
                type="button"
                className="rs-inline-link"
                onClick={onOpenTournament}
              >
                Open the full Tournament
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <p className="rs-empty">
              No completed tournament yet. Run one from the Tournament tab;
              the Research view will pick up the latest completed result.
            </p>
          )}
        </section>
      </div>

      <section className="rs-foot" aria-label="Research cautions">
        <BarChart3 className="h-4 w-4" aria-hidden="true" />
        <p>
          <strong>Report the instrument, not just the winner.</strong> The
          Arena campaign supports agreement claims; judged seed battles and the
          Tournament support quality claims; the Lab sweep supports blend
          sensitivity, with its own held-out caveat.
        </p>
      </section>
    </div>
  );
}
