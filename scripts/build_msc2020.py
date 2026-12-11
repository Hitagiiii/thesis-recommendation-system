#!/usr/bin/env python3
"""Build app/data/msc2020.json from the official AMS MSC2020 PDF.

Source:
    https://mathscinet.ams.org/msc/pdfs/classifications2020.pdf

The PDF is a printed hierarchy. This parser keeps three levels only:
the 2-digit top-level (`68-XX`), the 3-character section (`68Txx`) and
the 5-character class (`68T05`). Continuation lines are joined to the
entry they belong to; bracketed cross-references and brace notes are
removed from the short display name.

Usage:
    python scripts/build_msc2020.py path/to/classifications2020.pdf
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "app" / "data" / "msc2020.json"

ENTRY = re.compile(
    r"^(?P<code>\d{2}-XX|\d{2}-\d{2}|\d{2}[A-Z](?:xx|\d{2}))\s+(?P<rest>.*)$"
)
PAGE_NUMBER = re.compile(r"^\s*\d+\s*$")


def strip_notes(text: str) -> str:
    """Remove [See also ...] and {For ...} without eating real words."""

    previous = None

    while previous != text:
        previous = text
        text = re.sub(r"\{[^{}]*\}", " ", text)
        text = re.sub(r"\[[^\[\]]*\]", " ", text)

    # A few top-level descriptions carry a code parenthetical
    # ("Special functions (33-XX deals with ...)"). The code itself is
    # already in the entry; keep the display name clean.
    text = re.sub(r"\(\s*\d{2}-XX[^)]*\)", " ", text)

    text = re.sub(r"\s+", " ", text)
    return text.strip(" .;,")


def main(pdf_path: str) -> None:
    text_path = Path(tempfile.mkstemp(suffix=".txt")[1])
    subprocess.run(
        ["pdftotext", "-layout", pdf_path, str(text_path)],
        check=True,
    )

    lines = text_path.read_text(encoding="utf-8", errors="replace").splitlines()

    top: list[dict] = []
    sections: list[dict] = []
    classes: list[dict] = []

    current_top: dict | None = None
    current_section: dict | None = None
    current: dict | None = None
    current_level: str | None = None

    def flush() -> None:
        nonlocal current
        if current is None:
            return
        current["name"] = strip_notes(current.pop("raw"))
        if not current["name"]:
            current["name"] = current["code"]

        if current_level == "top":
            top.append(current)
        elif current_level == "section":
            sections.append(current)
        else:
            classes.append(current)
        current = None

    for raw_line in lines:
        line = raw_line.replace("\x0c", "").strip()
        if not line or PAGE_NUMBER.match(line):
            flush()
            continue

        match = ENTRY.match(line)
        if match:
            flush()
            code = match.group("code")
            rest = match.group("rest")

            if code.endswith("-XX"):
                current = {"code": code[:2], "raw": rest}
                current_level = "top"
                current_top = current
                current_section = None
            elif code.endswith("xx"):
                current = {
                    "code": code,
                    "top": code[:2],
                    "raw": rest,
                }
                current_level = "section"
                current_section = current
            else:
                current = {
                    "code": code,
                    "top": code[:2],
                    "section": current_section["code"]
                    if current_section
                    else None,
                    "raw": rest,
                }
                current_level = "class"
            continue

        # A wrapped description line belongs to the open entry. The
        # PDF does not indent these, so treat every non-code line as a
        # continuation while an entry is open.
        if current is not None:
            if current["raw"].endswith("-") and len(current["raw"]) > 1:
                current["raw"] = current["raw"][:-1]
                separator = ""
            else:
                separator = " "
            current["raw"] += separator + line
            continue

        # Prose before the first classification entry: ignore.
        flush()

    flush()

    payload = {
        "source": "MSC2020, American Mathematical Society",
        "source_url": "https://mathscinet.ams.org/msc/msc2020.html",
        "top": top,
        "sections": sections,
        "classes": classes,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(payload, indent=1, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    print(f"top: {len(top)}  sections: {len(sections)}  classes: {len(classes)}")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")

    if len(top) != 63:
        print(f"warning: expected 63 top-level entries, got {len(top)}")
    if len(classes) < 4000:
        print(f"warning: expected >4000 classes, got {len(classes)}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        raise SystemExit(2)
    main(sys.argv[1])
