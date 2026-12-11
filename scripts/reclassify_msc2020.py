#!/usr/bin/env python3
"""Reclassify the repository into MSC2020.

Dry run by default. With ``--apply`` it writes the new subject_category
values and leaves a timestamped SQLite backup next to the database.

Two rules matter:

* A paper the classifier cannot place is left alone unless
  ``--clear-unclassified`` is passed. Passing it removes the old
  invented label ("Biology: structural equation modeling") instead of
  keeping a wrong one.
* ``--only-missing`` fills blanks only and never touches a stored
  value, for a conservative first pass.

Examples:
    python scripts/reclassify_msc2020.py
    python scripts/reclassify_msc2020.py --apply --clear-unclassified
"""

from __future__ import annotations

import argparse
import shutil
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

# Allow `python scripts/reclassify_msc2020.py` from the project root.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import SessionLocal, engine
from app.models.models import Paper
from app.services.classification import _classify_paper_category

SAMPLE_SIZE = 25


def backup_database() -> Path | None:
    database = engine.url.database
    if not database or database == ":memory:":
        return None

    source = Path(database)
    target = source.with_name(
        f"{source.name}.bak-msc2020-{datetime.now():%Y%m%d-%H%M%S}"
    )
    shutil.copy2(source, target)
    return target


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="write the changes")
    parser.add_argument(
        "--clear-unclassified",
        action="store_true",
        help="clear old labels when no MSC2020 class is found",
    )
    parser.add_argument(
        "--only-missing",
        action="store_true",
        help="only fill blank subject_category values",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="classify at most N papers (for a quick review)",
    )
    args = parser.parse_args()

    db = SessionLocal()

    try:
        query = db.query(Paper)
        if args.limit:
            query = query.limit(args.limit)
        papers = query.all()

        after: Counter[str] = Counter()
        changes: list[tuple[int, str, str | None, str | None]] = []
        classified = cleared = kept = 0

        for paper in papers:
            old = paper.subject_category
            new = _classify_paper_category(paper)

            if args.only_missing and old:
                new = old

            if new:
                classified += 1
            elif args.clear_unclassified and old:
                cleared += 1
            else:
                kept += 1

            if new != old:
                changes.append((paper.id, paper.title or "", old, new))

            after[new or ""] += 1

            if args.apply:
                paper.subject_category = new

        if args.apply:
            backup = backup_database()
            db.commit()
            print(f"backup: {backup or 'not a file database'}")
        else:
            print("dry run: no rows written (pass --apply to write)")

        print(f"papers: {len(papers)}")
        print(f"classified: {classified}  cleared: {cleared}  untouched: {kept}")
        print(f"rows changed: {len(changes)}")

        print("\nnew subjects:")
        subjects = Counter()
        for value in after:
            if not value:
                subjects["(unclassified)"] += after[value]
            else:
                subject = value.split(":", 1)[0].strip()
                subjects[subject] += after[value]

        for subject, count in subjects.most_common(20):
            print(f"  {count:4}  {subject}")

        print(f"\nfirst {min(SAMPLE_SIZE, len(changes))} changes:")
        for paper_id, title, old, new in changes[:SAMPLE_SIZE]:
            print(f"\n  #{paper_id} {title[:90]}")
            print(f"    old: {old or '(blank)'}")
            print(f"    new: {new or '(unclassified)'}")

        if not args.apply and changes:
            print("\nRe-run with --apply to write these changes.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
