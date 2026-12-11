#!/usr/bin/env python3
"""Backfill the broad application-domain facet.

Dry run by default. ``--apply`` writes the values, calls ``init_db()``
first so the new ``papers.application_domain`` column exists, and leaves
a timestamped SQLite backup next to the database.

Examples:
    python scripts/backfill_application_domains.py
    python scripts/backfill_application_domains.py --apply
"""

from __future__ import annotations

import argparse
import shutil
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import SessionLocal, engine, init_db
from app.models.models import Paper
from app.services.domains import classify_domain


def backup_database() -> Path | None:
    database = engine.url.database
    if not database or database == ":memory:":
        return None

    source = Path(database)
    target = source.with_name(
        f"{source.name}.bak-domains-{datetime.now():%Y%m%d-%H%M%S}"
    )
    shutil.copy2(source, target)
    return target


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="write the changes")
    parser.add_argument(
        "--only-missing",
        action="store_true",
        help="keep an existing domain value",
    )
    parser.add_argument("--limit", type=int, default=None)
    args = parser.parse_args()

    if args.apply:
        init_db()

    db = SessionLocal()

    try:
        query = db.query(Paper)
        if args.limit:
            query = query.limit(args.limit)
        papers = query.all()

        distribution: Counter[str] = Counter()
        changed = 0

        for paper in papers:
            old = (paper.application_domain or "").strip()
            new = classify_domain(paper)

            if args.only_missing and old:
                new = old

            distribution[new] += 1

            if new != old:
                changed += 1
                if args.apply:
                    paper.application_domain = new

        if args.apply:
            backup = backup_database()
            db.commit()
            print(f"backup: {backup or 'not a file database'}")
        else:
            print("dry run: no rows written (pass --apply to write)")

        print(f"papers: {len(papers)}  changed: {changed}")
        for domain, count in distribution.most_common():
            print(f"  {count:4}  {domain}")

        if not args.apply and changed:
            print("\nRe-run with --apply to write these changes.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
