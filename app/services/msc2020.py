"""MSC2020 taxonomy.

The 2020 Mathematics Subject Classification is the authority for the
repository's subject and category fields. This module loads the
machine-readable copy built from the official AMS PDF
(``app/data/msc2020.json``) and formats it the way the rest of the app
stores a classification:

    "Computer science (MSC 68): 68T05 Learning and adaptive systems in artificial intelligence"

Everything before the first colon is the subject shown in the filter;
everything after it is the specific class. The format keeps the
existing ``subject_category`` column and the catalog split working
without a schema change, while every label now comes from MSC2020.

Rebuild the JSON with ``scripts/build_msc2020.py`` when the official
list changes.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "msc2020.json"


@lru_cache(maxsize=1)
def _load() -> dict:
    with DATA_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


@lru_cache(maxsize=1)
def top_by_code() -> dict[str, dict]:
    return {entry["code"]: entry for entry in _load()["top"]}


@lru_cache(maxsize=1)
def section_by_code() -> dict[str, dict]:
    return {entry["code"]: entry for entry in _load()["sections"]}


@lru_cache(maxsize=1)
def class_by_code() -> dict[str, dict]:
    return {entry["code"]: entry for entry in _load()["classes"]}


@lru_cache(maxsize=1)
def by_code() -> dict[str, dict]:
    """Every code, with its level attached."""

    merged: dict[str, dict] = {}

    for entry in _load()["top"]:
        merged[entry["code"]] = {**entry, "level": "top"}
    for entry in _load()["sections"]:
        merged[entry["code"]] = {**entry, "level": "section"}
    for entry in _load()["classes"]:
        merged[entry["code"]] = {**entry, "level": "class"}

    return merged


def normalize_code(code: str | None) -> str | None:
    """Accept ``68T05``, ``68t05``, ``68Txx``, ``68-XX`` or ``68``."""

    if not code:
        return None

    value = code.strip()
    upper = value.upper()

    if upper.endswith("-XX"):
        upper = upper[:-3]

    if re.fullmatch(r"\d{2}[A-Z]XX", upper):
        value = upper[:3] + "xx"
    elif re.fullmatch(r"\d{2}", upper):
        value = upper
    else:
        value = upper

    if value in by_code():
        return value

    if value[:2] in top_by_code() and len(value) == 2:
        return value[:2]

    return None


def get(code: str | None) -> dict | None:
    normalized = normalize_code(code)
    return by_code().get(normalized) if normalized else None


def top_of(code: str | None) -> dict | None:
    entry = get(code)
    if entry is None:
        return None
    return top_by_code().get(entry.get("top", entry["code"]))


def label(code: str | None) -> str | None:
    """``68T05 Learning and adaptive systems in artificial intelligence``."""

    entry = get(code)
    if entry is None:
        return None

    display_code = (
        f"{entry['code']}-XX"
        if entry.get("level") == "top"
        else entry["code"]
    )
    return f"{display_code} {entry['name']}"


def subject_name(code: str | None) -> str | None:
    """``Computer science (MSC 68)``."""

    top = top_of(code)
    if top is None:
        return None
    return f"{top['name']} (MSC {top['code']})"


def subject_category(code: str | None) -> str | None:
    """The stored ``subject_category`` value for an MSC code."""

    entry = get(code)
    top = top_of(code)

    if entry is None or top is None:
        return None

    return f"{subject_name(code)}: {label(code)}"


def top_subjects() -> list[str]:
    """The 63 top-level subjects, in MSC order."""

    return [
        f"{entry['name']} (MSC {entry['code']})"
        for entry in _load()["top"]
    ]


def top_choices() -> list[tuple[str, str]]:
    """``(code, subject label)`` pairs for pickers."""

    return [
        (entry["code"], f"{entry['name']} (MSC {entry['code']})")
        for entry in _load()["top"]
    ]


def is_msc_value(value: str | None) -> bool:
    if not value or ":" not in value:
        return False
    subject = value.split(":", 1)[0].strip()
    return "(MSC " in subject and subject.endswith(")")


def parse_subject_category(value: str | None) -> tuple[str, str] | None:
    """Split a stored value into ``(subject, category)``."""

    if not value or ":" not in value:
        return None

    subject, category = value.split(":", 1)
    subject = subject.strip()
    category = category.strip()

    if not subject or not category:
        return None

    return subject, category
