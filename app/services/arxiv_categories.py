"""arXiv category recognition, mapped to MSC2020.

arXiv papers carry one or more category codes (``cs.LG``, ``math.OC``,
``stat.ML``). Each code is translated to the closest MSC2020 class, so
an arXiv import lands in the same taxonomy as every other record. The
primary category wins; if it has no mapping, the first mapped category
in the list is used. Unknown codes return None and the text classifier
gets its normal turn.
"""

from app.services import msc2020

# arXiv category code -> MSC2020 code.
ARXIV_CATEGORY_MAP: dict[str, str] = {
    # ---- computer science ----------------------------------------
    "cs.LG": "68T05",
    "cs.AI": "68T05",
    "cs.CV": "68T45",
    "cs.NE": "68T07",
    "cs.CL": "68T50",
    "cs.IR": "68P20",
    "cs.DS": "68W40",
    "cs.CC": "68Q25",
    "cs.DM": "05Cxx",
    "cs.DC": "68M14",
    "cs.SE": "68N30",
    "cs.DB": "68P15",
    "cs.CR": "68M25",
    "cs.CY": "68U35",
    "cs.HC": "68U35",
    "cs.MA": "68T42",
    "cs.GT": "91Axx",
    "cs.SY": "93",
    "cs.RO": "93C85",
    "cs.AR": "68M07",
    "cs.CE": "68",
    "cs.NI": "68M12",
    "cs.OS": "68N25",
    "cs.PL": "68N15",
    "cs.PF": "68M20",
    "cs.SC": "68W30",
    "cs.LO": "03B70",
    "cs.FL": "68Q45",
    "cs.CG": "68U05",
    "cs.GR": "68U05",
    "cs.IT": "94Axx",
    "cs.NA": "65",
    "cs.MM": "68U35",
    "cs.SD": "94A12",
    # ---- mathematics ---------------------------------------------
    "math.OC": "90Cxx",
    "math.DS": "37",
    "math.NA": "65",
    "math.PR": "60",
    "math.ST": "62",
    "math.CO": "05Cxx",
    "math.AP": "35",
    "math.CA": "42",
    "math.FA": "46",
    "math.AG": "14",
    "math.NT": "11",
    "math.AT": "55",
    "math.GT": "57",
    "math.LO": "03",
    "math.GR": "20",
    "math.RT": "22",
    "math.RA": "16",
    "math.AC": "13",
    "math.CV": "30",
    "math.DG": "53",
    "math.GN": "54",
    "math.MG": "51",
    "math.SP": "47",
    "math-ph": "81",
    # ---- statistics ----------------------------------------------
    "stat.ML": "68T05",
    "stat.ME": "62Fxx",
    "stat.AP": "62Pxx",
    "stat.CO": "62-08",
    "stat.TH": "62Fxx",
    # ---- electrical engineering / systems ------------------------
    "eess.SP": "94A12",
    "eess.AS": "68T10",
    "eess.IV": "68T45",
    "eess.SY": "93",
    # ---- biology, economics, physics -----------------------------
    "q-bio.QM": "92",
    "q-bio.PE": "92Dxx",
    "q-bio.GN": "92Dxx",
    "q-bio.NC": "92Cxx",
    "q-bio.CB": "92Cxx",
    "q-fin.EC": "91Bxx",
    "q-fin.ST": "91Gxx",
    "q-fin.TR": "91Gxx",
    "q-fin.PM": "91Gxx",
    "q-fin.RM": "91Gxx",
    "physics.data-an": "62",
    "physics.comp-ph": "65",
    "physics.class-ph": "70",
    "physics.flu-dyn": "76",
    "physics.optics": "78",
}


def _ordered_categories(
    primary_category: str | None,
    categories: list[str] | None,
) -> list[str]:
    ordered: list[str] = []

    if primary_category:
        ordered.append(primary_category)

    if categories:
        ordered.extend(
            code for code in categories if code != primary_category
        )

    return ordered


def arxiv_to_subject_category(
    primary_category: str | None,
    categories: list[str] | None = None,
) -> str | None:
    """Map arXiv category codes to an MSC2020 ``subject_category``."""

    for code in _ordered_categories(primary_category, categories):
        mapped = ARXIV_CATEGORY_MAP.get(code)
        if mapped is None:
            continue

        formatted = msc2020.subject_category(mapped)
        if formatted:
            return formatted

    return None


def arxiv_category_names(
    categories: list[str] | None,
) -> list[str]:
    """MSC2020 class names for the mapped arXiv codes.

    Deduplicated and in the order the codes appeared; used to fill the
    paper's keywords so the recommendation engine can search on them.
    Unknown codes are skipped.
    """

    names: list[str] = []

    for code in categories or []:
        mapped = ARXIV_CATEGORY_MAP.get(code)
        if mapped is None:
            continue

        entry = msc2020.get(mapped)
        if entry is None:
            continue

        if entry["name"] not in names:
            names.append(entry["name"])

    return names
