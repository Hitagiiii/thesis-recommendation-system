"""Repository catalog.

The canonical subject / category / document-type taxonomy lives here.
Subjects and categories come from MSC2020; the /api/catalog endpoint
returns the MSC seed list merged with every value actually stored in
the papers table. A paper classified into a class that was never seen
before automatically extends the catalog on the next fetch.
"""

from app.services import msc2020
from app.services.domains import DOMAINS

# Broad application areas (independent of MSC2020).
DEFAULT_DOMAINS = list(DOMAINS)

# The 63 top-level MSC2020 subjects, in classification order.
DEFAULT_SUBJECTS = msc2020.top_subjects()

# A small seed of concrete classes for the first dropdown render. The
# catalog adds every class actually stored, so the useful list grows
# from the repository itself.
DEFAULT_CATEGORIES = [
    label
    for label in (
        msc2020.label("68T05"),   # machine learning
        msc2020.label("68T07"),   # neural networks / deep learning
        msc2020.label("68T50"),   # natural language processing
        msc2020.label("68P20"),   # information retrieval
        msc2020.label("68P15"),   # database theory
        msc2020.label("68U35"),   # information systems
        msc2020.label("62J05"),   # linear regression
        msc2020.label("62H25"),   # factor analysis / SEM
        msc2020.label("05Cxx"),   # graph theory
        msc2020.label("15A83"),   # matrix completion
        msc2020.label("90B60"),   # marketing / advertising
        msc2020.label("91D30"),   # social networks
        msc2020.label("97Dxx"),   # mathematics education
    )
    if label
]

DEFAULT_DOCUMENT_TYPES = [
    "Journal Article",
    "Conference Paper",
    "Thesis",
    "Technical Report",
]


def merge_defaults(defaults: list[str], seen_values: list[str]) -> list[str]:
    """Seed order first (deduped), then any stored values appended."""
    merged: list[str] = []
    known: set[str] = set()

    for item in defaults:
        merged.append(item)
        known.add(item.lower())

    for item in seen_values:
        if item.lower() not in known:
            merged.append(item)
            known.add(item.lower())

    return merged
