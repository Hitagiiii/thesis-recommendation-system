"""Fill empty subject categories with MSC2020 classes.

Kept for compatibility with the old command name. It never overwrites
a stored value and never clears one; the full migration (including
clearing the old non-MSC labels) lives in
``scripts/reclassify_msc2020.py``.
"""

from __future__ import annotations

import sys
from pathlib import Path

# Allow `python scripts/classify_existing_papers.py` from the project root.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import SessionLocal
from app.models.models import Paper
from app.services.classification import _classify_paper_category


def main() -> None:
    db = SessionLocal()

    try:
        papers = db.query(Paper).all()
        filled = 0

        for paper in papers:
            if (paper.subject_category or "").strip():
                continue

            category = _classify_paper_category(paper)
            if category:
                paper.subject_category = category
                filled += 1

        db.commit()
        print(f"Filled {filled} blank subject category value(s) with MSC2020.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
