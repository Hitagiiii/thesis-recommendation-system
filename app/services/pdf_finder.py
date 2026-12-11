"""
Finds a candidate PDF for a paper that doesn't have one stored yet --
e.g. one just imported from a Google Scholar / pasted BibTeX citation.

Search strategy (in order, first successful source wins but all found
candidates are returned so the user can pick):

    0. If the paper has no DOI on file (common for Google Scholar
       BibTeX exports, which almost never include one), Crossref is
       used to resolve one from the title/author, so Unpaywall --
       the strongest source -- isn't skipped just because the .bib
       file didn't have a doi field. (PDF uploads increasingly skip
       this step entirely: app/services/extraction.py now reads a DOI
       straight off the PDF's own text first, a PDF metadata recognizer
       style, so there's often already a DOI on file by the time this
       runs.)
    1. Unpaywall, by DOI (if the paper has one, or one was just
       resolved via Crossref) -- the most reliable source for a
       legally open-access PDF.
    2. Crossref's own `link` metadata, by DOI -- some publishers list
       a direct PDF link in Crossref itself, independent of Unpaywall.
    3. Semantic Scholar, by title -- covers papers without a DOI on
       file, and also surfaces a DOI we didn't have yet.
    4. arXiv, by title -- useful for preprints Unpaywall/Semantic
       Scholar don't have OA links for. Falls back to a looser,
       word-based query if the exact-phrase query returns nothing.
    5. OpenAlex, by title -- aggregates OA locations from Crossref,
       PubMed, and institutional repositories.
    6. (Optional) Google Scholar itself, via SerpApi -- Scholar has no
       public API and scraping it directly gets blocked/CAPTCHA'd and
       breaks its ToS, so this is only enabled if a SERPAPI_API_KEY
       environment variable is set. It's a no-op otherwise.

Candidates are scored on title similarity, then adjusted using two
extra signals when they're available on both sides:

    - Publication year   -- exact match boosts confidence, a gap of
      more than one year penalizes it (two unrelated papers rarely
      share both a near-identical title AND the same year).
    - Author overlap      -- if any of the paper's BibTeX author last
      names appears among the candidate's listed authors, that's a
      strong positive signal; if both sides have author data and none
      overlap at all, that's a negative signal.

Title similarity itself blends two measures (see title_similarity):
a character-sequence ratio and a word-token overlap ratio, taking the
higher of the two. A pure character-sequence ratio is brutally
sensitive to word reordering and subtitle differences ("X: a study of
Y" vs "X -- a study of Y"), which was silently killing otherwise-good
matches.

Metadata enrichment (see app/services/metadata_enrichment.py):
    Every search function below already downloads a candidate's title,
    abstract, publication year, and author list from the external
    source -- it used to use that data only to compute the confidence
    score above, then discard everything except the DOI. PdfCandidate
    now carries abstract/publication_year/authors alongside the fields
    the API response uses, so metadata_enrichment.py can fill a
    paper's own missing/corrupted fields from whichever candidate
    matched best, instead of that data being thrown away.

Once the user confirms a candidate, download_and_attach_pdf() downloads
it and -- before saving it -- runs two checks directly against the
downloaded file itself, rather than trusting a search API's metadata:

    1. Title re-extraction -- the same extractor used for normal PDF
       uploads re-reads the PDF's own title and compares it to the
       paper's BibTeX title.
    2. DOI-in-text check -- if the paper has a DOI on file, the PDF's
       text (first few pages) is scanned for that exact DOI string.
       A DOI printed on the document itself is very strong evidence
       it's the right paper -- stronger than any title-similarity
       heuristic, since it isn't fooled by similar-sounding papers.

Every source here only surfaces legally open-access copies (publisher
OA, repository copies, or preprints), never a scraped/paywalled PDF.
Nothing is downloaded until the user confirms a candidate from
GET /api/papers/{id}/find-pdf via POST /api/papers/{id}/attach-pdf.

DEBUGGING "it returns nothing":
    Set the logger for this module to DEBUG
    (logging.getLogger("app.services.recommendation.pdf_finder")) and
    call find_pdf_candidates(paper, include_rejected=True). Every
    source now logs why it came back empty (network error, no OA
    location, rate-limited, etc.) instead of silently returning [],
    and rejected candidates are returned with their score and the
    reason they were filtered out.
"""

from __future__ import annotations

import copy
import logging
import os
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, asdict
from difflib import SequenceMatcher
from pathlib import Path
from tempfile import NamedTemporaryFile

import pdfplumber
import requests

from app.services.url_safety import UnsafeUrlError, safe_get

from app.models.models import Paper
from app.services.storage import save_paper_file
from app.services.extraction import extract_metadata_from_pdf

logger = logging.getLogger(__name__)

# Contact address required by Unpaywall's terms of use ("polite pool").
# Swap this for a real contact address for this deployment.
UNPAYWALL_CONTACT_EMAIL = "research-dev@example.com"

# Optional: set these environment variables to unlock higher rate
# limits / extra sources. Both are no-ops if left unset.
SEMANTIC_SCHOLAR_API_KEY = os.environ.get("SEMANTIC_SCHOLAR_API_KEY")
SERPAPI_API_KEY = os.environ.get("SERPAPI_API_KEY")

REQUEST_TIMEOUT = 10  # seconds
MAX_PDF_BYTES = 50 * 1024 * 1024  # 50 MB safety cap
MAX_RETRIES = 2
RETRY_BACKOFF_SECONDS = 1.5
MAX_429_BACKOFF_SECONDS = 8

# ---------------------------------------------------------------------
# Result cache
#
# One import normally searches for the same paper twice: /api/papers/
# preview runs the finder so candidates can be shown before saving,
# then upload_paper()'s background enrichment runs it again. Keying the
# result list on DOI (or normalized title + year) with a short TTL makes
# the second search -- and any manual "Find PDF Online" retry of the
# same paper -- free instead of re-running all six sources.
#
# Empty results are cached too, but for much less long: a transient
# outage shouldn't lock a paper out of finding a PDF for 15 minutes.
# ---------------------------------------------------------------------

RESULT_CACHE_TTL_SECONDS = 15 * 60
RESULT_CACHE_EMPTY_TTL_SECONDS = 60
RESULT_CACHE_MAX_ENTRIES = 256

_RESULT_CACHE_LOCK = threading.Lock()
_RESULT_CACHE: dict[str, tuple[float, list["PdfCandidate"]]] = {}

# Below this title-similarity score, a candidate is dropped rather than
# shown -- a low-confidence "match" does more harm than good in a
# confirm-first flow, since the person is trusting the title at a glance.
# Lowered from 0.55: the blended similarity score in title_similarity
# is stricter about *wrong* matches than plain SequenceMatcher was, so
# this can afford to be a bit more permissive without letting garbage
# through.
MIN_CONFIDENCE = 0.5

# Below this title-similarity score between the paper's BibTeX title
# and the title actually extracted from the downloaded PDF, the PDF is
# rejected as a likely wrong-paper match rather than attached.
MIN_DOWNLOAD_TITLE_MATCH = 0.4

# How many pages of the downloaded PDF to scan when checking whether
# its text contains the paper's known DOI.
DOI_SCAN_MAX_PAGES = 3

# Minimum combined (title + author) score required before a
# Crossref-resolved DOI is trusted enough to feed into Unpaywall.
# Lowered from 0.8 -- that threshold was rejecting a lot of true
# matches whose Scholar-exported title differs slightly from the
# publisher's title and which have no author data to cross-check
# against. Still well above MIN_CONFIDENCE since a wrong DOI here
# would feed a wrong-paper PDF straight into Unpaywall as if
# confirmed.
MIN_CROSSREF_DOI_MATCH = 0.72


@dataclass
class PdfCandidate:
    url: str
    source: str            # "unpaywall" | "crossref" | "semantic_scholar" | "arxiv" | "openalex" | "google_scholar"
    title: str | None
    confidence: float      # 0.0-1.0, title + year + author based
    landing_page_url: str | None = None
    license: str | None = None

    # -------------------------------------------------------------
    # Enrichment-only fields.
    #
    # Not part of PdfCandidateOut (app/schemas.py) -- FastAPI/Pydantic
    # silently drops unrecognized keys, so these ride along on every
    # candidate returned by find_pdf_candidates() without changing the
    # /find-pdf API response shape. metadata_enrichment.py reads them
    # to fill in a paper's own missing/corrupted title, abstract,
    # publication year, or author -- data every source below already
    # fetches to compute `confidence`, which previously got thrown
    # away right after scoring.
    # -------------------------------------------------------------
    abstract: str | None = None
    publication_year: int | None = None
    authors: list[str] | None = None

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class RejectedCandidate:
    url: str
    source: str
    title: str | None
    confidence: float
    reason: str

    def to_dict(self) -> dict:
        return asdict(self)


# ---------------------------------------------------------------------
# HTTP helper with basic retry/backoff (mainly for Semantic Scholar's
# aggressive unauthenticated rate limiting, but used generally so any
# source's transient failure gets one or two retries instead of
# silently giving up)
# ---------------------------------------------------------------------

_SESSION_LOCAL = threading.local()

# A polite User-Agent on every outbound request. Crossref's etiquette
# asks for a contactable UA, and the others ignore it.
_DEFAULT_UA = f"PaperRec/1.0 (mailto:{UNPAYWALL_CONTACT_EMAIL})"


def _http() -> requests.Session:
    """Per-thread keep-alive session.

    ``requests.get`` builds a throwaway Session per call, so every
    source paid a fresh TCP + TLS handshake on every query. Sessions
    are not thread-safe, so each worker thread keeps its own and
    reuses its pooled connection across calls.
    """
    session = getattr(_SESSION_LOCAL, "session", None)

    if session is None:
        session = requests.Session()
        adapter = requests.adapters.HTTPAdapter(
            pool_connections=4,
            pool_maxsize=8,
            max_retries=0,  # retries are handled below, with backoff
        )
        session.mount("https://", adapter)
        session.mount("http://", adapter)
        session.headers["User-Agent"] = _DEFAULT_UA
        _SESSION_LOCAL.session = session

    return session


# ---------------------------------------------------------------------
# Source health
#
# _get_with_retry is the single choke point for every outbound call, so
# it is also the natural place to notice that a source is unhealthy.
# web_search reads this to decide whether a source is worth asking at
# all (see its circuit breaker) instead of sleeping through a retry
# ladder on every single query.
# ---------------------------------------------------------------------

_HEALTH_LOCK = threading.Lock()
_SOURCE_HEALTH: dict[str, dict[str, int]] = {}


def _record_health(source: str, status: int | None) -> None:
    with _HEALTH_LOCK:
        entry = _SOURCE_HEALTH.setdefault(
            source, {"consecutive_429": 0, "consecutive_errors": 0}
        )

        if status == 429:
            entry["consecutive_429"] += 1
            entry["consecutive_errors"] = 0
        elif status is None or not (200 <= status < 300):
            entry["consecutive_errors"] += 1
            entry["consecutive_429"] = 0
        else:
            entry["consecutive_429"] = 0
            entry["consecutive_errors"] = 0


def source_health(source: str) -> dict[str, int]:
    """Snapshot of a source's recent failure counters."""
    with _HEALTH_LOCK:
        return dict(
            _SOURCE_HEALTH.get(
                source, {"consecutive_429": 0, "consecutive_errors": 0}
            )
        )


def _get_with_retry(
    url: str,
    *,
    params: dict | None = None,
    headers: dict | None = None,
    source: str,
    respect_429_backoff: bool = True,
) -> requests.Response | None:
    """Fetch a URL with retries.

    respect_429_backoff controls what happens on a 429. The default
    (True) honors Retry-After with a capped sleep, which is the right
    behavior for background PDF discovery where nothing is waiting.

    Interactive callers pass False: there, a rate limit means "ask
    again much later", not "block this response while you wait". Those
    callers already avoid hammering via web_search's circuit breaker,
    so waiting inside the request only adds latency.
    """
    last_error: str | None = None

    for attempt in range(1, MAX_RETRIES + 2):  # e.g. 3 total attempts
        try:
            response = _http().get(
                url, params=params, headers=headers, timeout=REQUEST_TIMEOUT
            )
        except requests.RequestException as exc:
            last_error = f"network error: {exc}"
            _record_health(source, None)
            logger.debug("[%s] attempt %d failed: %s", source, attempt, last_error)
            time.sleep(RETRY_BACKOFF_SECONDS * attempt)
            continue

        if response.status_code == 429 and attempt <= MAX_RETRIES:
            _record_health(source, 429)

            if not respect_429_backoff:
                logger.debug(
                    "[%s] rate-limited (429), not waiting", source
                )
                return response  # let the caller degrade gracefully

            retry_after = response.headers.get("Retry-After")
            # Cap the polite wait: honoring a long Retry-After
            # would stall the request for minutes.
            delay = min(
                float(retry_after) if retry_after else RETRY_BACKOFF_SECONDS * attempt,
                MAX_429_BACKOFF_SECONDS,
            )
            logger.debug(
                "[%s] rate-limited (429), retrying in %.1fs (attempt %d)",
                source, delay, attempt,
            )
            time.sleep(delay)
            continue

        if not response.ok:
            _record_health(source, response.status_code)
            logger.debug(
                "[%s] HTTP %d for %s", source, response.status_code, url
            )
            return response  # let the caller decide; still return it

        _record_health(source, response.status_code)
        return response

    _record_health(source, None)
    logger.debug("[%s] giving up after retries: %s", source, last_error)
    return None


# ---------------------------------------------------------------------
# Title-similarity helper (used to rank/filter candidates)
# ---------------------------------------------------------------------

_STOPWORDS = {
    "a", "an", "the", "of", "and", "or", "for", "on", "in", "to",
    "with", "using", "toward", "towards", "via", "through",
}


def _normalize_title(title: str | None) -> str:
    if not title:
        return ""
    title = title.lower()
    title = re.sub(r"[^\w\s]", " ", title)
    return " ".join(title.split())


def _title_tokens(title: str | None) -> set[str]:
    normalized = _normalize_title(title)
    return {t for t in normalized.split() if len(t) > 2 and t not in _STOPWORDS}


def _token_overlap_score(a: str | None, b: str | None) -> float:
    """
    Jaccard overlap of significant word tokens. Robust to word
    reordering and short subtitle differences that punish a pure
    character-sequence comparison.
    """
    tokens_a, tokens_b = _title_tokens(a), _title_tokens(b)
    if not tokens_a or not tokens_b:
        return 0.0
    intersection = tokens_a & tokens_b
    union = tokens_a | tokens_b
    return len(intersection) / len(union)


def title_similarity(a: str | None, b: str | None) -> float:
    """
    Blends a character-sequence ratio with a word-token overlap ratio
    and takes the higher of the two. Either measure alone has a
    failure mode the other doesn't: SequenceMatcher tanks on reordered
    words or a dropped/added subtitle; token overlap tanks on
    near-duplicate phrasing with very different wording. A genuine
    match usually scores well on at least one of them.
    """
    a_norm, b_norm = _normalize_title(a), _normalize_title(b)
    if not a_norm or not b_norm:
        return 0.0

    sequence_score = SequenceMatcher(None, a_norm, b_norm).ratio()
    token_score = _token_overlap_score(a, b)

    return max(sequence_score, token_score)


# ---------------------------------------------------------------------
# Year cross-check helper (used to boost/penalize title-based scores)
# ---------------------------------------------------------------------

def _apply_year_adjustment(
    base_score: float,
    paper_year: int | None,
    candidate_year: int | None,
) -> float:
    """
    Nudges a confidence score using publication year, when both years
    are known:

        - Exact year match      -> small confidence boost.
        - Off by one year       -> left unchanged (common due to
                                    preprint vs. publication-date gaps).
        - Off by more than one  -> confidence penalty. Two unrelated
                                    papers rarely share both a very
                                    similar title AND the same year, so
                                    a year mismatch is a signal this is
                                    the wrong paper.
    """
    if paper_year is None or candidate_year is None:
        return base_score

    diff = abs(paper_year - candidate_year)

    if diff == 0:
        return min(1.0, base_score + 0.1)
    if diff <= 1:
        return base_score
    return max(0.0, base_score - 0.2)


# ---------------------------------------------------------------------
# Author cross-check helper (used to boost/penalize title-based scores)
# ---------------------------------------------------------------------

def _extract_author_last_names(author_field: str | None) -> list[str]:
    """
    Pulls last names out of the paper's stored author string.

    The repository stores authors in BibTeX-derived form, e.g.:

        "Vaswani, Ashish and Shazeer, Noam and Parmar, Niki"

    or occasionally just a plain name without a comma. Either way, the
    piece before the first comma (or the whole chunk, if no comma) is
    treated as the last name for matching purposes.
    """
    if not author_field:
        return []

    last_names = []

    for chunk in author_field.split(" and "):
        chunk = chunk.strip()
        if not chunk:
            continue

        last_name = chunk.split(",")[0].strip()
        if len(last_name) >= 2:
            last_names.append(last_name.lower())

    return last_names


def _apply_author_adjustment(
    base_score: float,
    paper_last_names: list[str],
    candidate_authors: list[str] | None,
) -> float:
    """
    Nudges a confidence score using author overlap, when both sides
    have author data:

        - At least one shared author -> small confidence boost.
        - Both sides known, zero overlap -> confidence penalty.
        - Either side missing author data -> left unchanged (can't
          compare what isn't there).
    """
    if not paper_last_names or not candidate_authors:
        return base_score

    candidate_text = " ".join(candidate_authors).lower()

    has_overlap = any(
        last_name in candidate_text for last_name in paper_last_names
    )

    if has_overlap:
        return min(1.0, base_score + 0.1)

    return max(0.0, base_score - 0.1)


# ---------------------------------------------------------------------
# OpenAlex abstract reconstruction
# ---------------------------------------------------------------------

def _reconstruct_openalex_abstract(
    inverted_index: dict[str, list[int]] | None,
) -> str | None:
    """
    OpenAlex returns an abstract as `abstract_inverted_index` -- a
    word -> [positions] map instead of running text (a copyright-
    avoidance format) -- e.g.:

        {"Neural": [0], "networks": [1], "are": [2], ...}

    This rebuilds a plain-text abstract by placing each word back at
    its recorded position(s). Good enough for keyword search / display
    purposes; not guaranteed to reproduce the original's exact
    formatting or punctuation spacing.
    """
    if not inverted_index:
        return None

    try:
        max_position = max(
            position
            for positions in inverted_index.values()
            for position in positions
        )
    except ValueError:
        return None

    words: list[str] = [""] * (max_position + 1)

    for word, positions in inverted_index.items():
        for position in positions:
            if 0 <= position <= max_position:
                words[position] = word

    abstract = " ".join(word for word in words if word)
    abstract = " ".join(abstract.split())

    return abstract or None


# ---------------------------------------------------------------------
# DOI resolution via Crossref (for papers with no DOI on file --
# common for Google Scholar BibTeX exports, and for any PDF upload
# where extraction.py's own DOI-in-text scan came up empty)
# ---------------------------------------------------------------------

def _crossref_search(paper: Paper, rows: int = 5) -> list[dict]:
    if not paper.title:
        return []

    response = _get_with_retry(
        "https://api.crossref.org/works",
        params={
            "query.bibliographic": paper.title,
            "rows": rows,
            "mailto": UNPAYWALL_CONTACT_EMAIL,
        },
        source="crossref",
    )

    if response is None:
        logger.debug("[crossref] no response after retries for title=%r", paper.title)
        return []

    if not response.ok:
        logger.debug(
            "[crossref] HTTP %d for title=%r", response.status_code, paper.title
        )
        return []

    return response.json().get("message", {}).get("items", []) or []


def _resolve_doi_via_crossref(paper: Paper) -> str | None:
    """
    Looks up a likely DOI for this paper using Crossref's free
    bibliographic search, when the paper has no DOI on file. Only
    returns a DOI if the top result's title (and author overlap, when
    available) is a strong match -- otherwise returns None rather
    than guessing.
    """
    items = _crossref_search(paper)
    paper_last_names = _extract_author_last_names(paper.author)

    best_score = 0.0
    best_doi = None

    for item in items:
        candidate_title = " ".join(item.get("title") or [])
        score = title_similarity(paper.title, candidate_title)

        candidate_authors = [
            f"{a.get('given', '')} {a.get('family', '')}".strip()
            for a in (item.get("author") or [])
            if a.get("family")
        ]
        score = _apply_author_adjustment(score, paper_last_names, candidate_authors)

        if score > best_score:
            best_score = score
            best_doi = item.get("DOI")

    if best_doi and best_score >= MIN_CROSSREF_DOI_MATCH:
        logger.debug(
            "[crossref] resolved DOI %s for title=%r (score=%.2f)",
            best_doi, paper.title, best_score,
        )
        return best_doi

    logger.debug(
        "[crossref] no confident DOI match for title=%r (best_score=%.2f, "
        "threshold=%.2f)",
        paper.title, best_score, MIN_CROSSREF_DOI_MATCH,
    )
    return None


def _search_crossref_pdf_links(paper: Paper) -> list[PdfCandidate]:
    """
    Crossref sometimes lists a direct `link` entry with
    content-type "application/pdf" for a work -- independent of
    whether Unpaywall has indexed an OA copy. Cheap extra source once
    we're already querying Crossref for DOI resolution.
    """
    items = _crossref_search(paper)
    paper_last_names = _extract_author_last_names(paper.author)

    candidates: list[PdfCandidate] = []

    for item in items:
        pdf_link = next(
            (
                link.get("URL")
                for link in (item.get("link") or [])
                if (link.get("content-type") or "").lower() == "application/pdf"
            ),
            None,
        )
        if not pdf_link:
            continue

        candidate_title = " ".join(item.get("title") or [])
        candidate_year = None
        for date_field in ("published-print", "published-online", "issued"):
            parts = (item.get(date_field) or {}).get("date-parts")
            if parts and parts[0]:
                candidate_year = parts[0][0]
                break

        candidate_authors = [
            f"{a.get('given', '')} {a.get('family', '')}".strip()
            for a in (item.get("author") or [])
            if a.get("family")
        ]

        base_confidence = title_similarity(paper.title, candidate_title)
        confidence = _apply_year_adjustment(
            base_confidence, paper.publication_year, candidate_year
        )
        confidence = _apply_author_adjustment(
            confidence, paper_last_names, candidate_authors
        )

        candidates.append(
            PdfCandidate(
                url=pdf_link,
                source="crossref",
                title=candidate_title or None,
                confidence=confidence,
                landing_page_url=item.get("URL"),
                publication_year=candidate_year,
                authors=candidate_authors or None,
            )
        )

    return candidates


# ---------------------------------------------------------------------
# Source 1 -- Unpaywall (by DOI)
# ---------------------------------------------------------------------

def _search_unpaywall(paper: Paper) -> list[PdfCandidate]:
    if not paper.doi:
        logger.debug("[unpaywall] skipped: paper has no DOI")
        return []

    doi = paper.doi.strip()
    url = f"https://api.unpaywall.org/v2/{doi}"

    response = _get_with_retry(
        url, params={"email": UNPAYWALL_CONTACT_EMAIL}, source="unpaywall"
    )

    if response is None:
        logger.debug("[unpaywall] no response after retries for DOI=%s", doi)
        return []

    if not response.ok:
        logger.debug("[unpaywall] HTTP %d for DOI=%s", response.status_code, doi)
        return []

    data = response.json()
    candidates: list[PdfCandidate] = []

    locations = []
    if data.get("best_oa_location"):
        locations.append(data["best_oa_location"])
    for loc in data.get("oa_locations", []) or []:
        if loc not in locations:
            locations.append(loc)

    if not locations:
        logger.debug("[unpaywall] DOI=%s found but has no OA location", doi)

    result_title = data.get("title") or paper.title
    result_year = data.get("year")

    result_authors = [
        f"{a.get('given', '')} {a.get('family', '')}".strip()
        for a in (data.get("z_authors") or [])
        if a.get("family")
    ]

    paper_last_names = _extract_author_last_names(paper.author)

    for loc in locations:
        pdf_url = loc.get("url_for_pdf") or loc.get("url")
        if not pdf_url:
            continue

        base_confidence = max(title_similarity(paper.title, result_title), 0.9)
        confidence = _apply_year_adjustment(
            base_confidence, paper.publication_year, result_year
        )
        confidence = _apply_author_adjustment(
            confidence, paper_last_names, result_authors
        )

        candidates.append(
            PdfCandidate(
                url=pdf_url,
                source="unpaywall",
                title=result_title,
                confidence=confidence,
                landing_page_url=loc.get("url_for_landing_page"),
                license=loc.get("license"),
                publication_year=result_year,
                authors=result_authors or None,
                # Unpaywall's API doesn't return an abstract.
            )
        )

    return candidates


# ---------------------------------------------------------------------
# Source 2 -- Semantic Scholar (by title)
# ---------------------------------------------------------------------

def _search_semantic_scholar(paper: Paper) -> list[PdfCandidate]:
    if not paper.title:
        return []

    headers = {"x-api-key": SEMANTIC_SCHOLAR_API_KEY} if SEMANTIC_SCHOLAR_API_KEY else None

    response = _get_with_retry(
        "https://api.semanticscholar.org/graph/v1/paper/search",
        params={
            "query": paper.title,
            "limit": 5,
            # "abstract" added so metadata_enrichment.py can offer it
            # as a fill-in when a paper's own abstract extraction
            # failed or came back too short to pass validate_paper().
            "fields": "title,year,authors,abstract,openAccessPdf,externalIds",
        },
        headers=headers,
        source="semantic_scholar",
    )

    if response is None:
        logger.debug(
            "[semantic_scholar] no response after retries for title=%r", paper.title
        )
        return []

    if not response.ok:
        if response.status_code == 429:
            logger.debug(
                "[semantic_scholar] still rate-limited after retries -- consider "
                "setting SEMANTIC_SCHOLAR_API_KEY for a higher quota"
            )
        else:
            logger.debug(
                "[semantic_scholar] HTTP %d for title=%r",
                response.status_code, paper.title,
            )
        return []

    candidates: list[PdfCandidate] = []
    paper_last_names = _extract_author_last_names(paper.author)

    results = response.json().get("data", []) or []
    if not results:
        logger.debug("[semantic_scholar] zero results for title=%r", paper.title)

    for result in results:
        pdf_info = result.get("openAccessPdf")
        if not pdf_info or not pdf_info.get("url"):
            continue

        result_title = result.get("title")
        result_year = result.get("year")
        result_authors = [
            a.get("name", "")
            for a in (result.get("authors") or [])
            if a.get("name")
        ]

        base_confidence = title_similarity(paper.title, result_title)
        confidence = _apply_year_adjustment(
            base_confidence, paper.publication_year, result_year
        )
        confidence = _apply_author_adjustment(
            confidence, paper_last_names, result_authors
        )

        candidates.append(
            PdfCandidate(
                url=pdf_info["url"],
                source="semantic_scholar",
                title=result_title,
                confidence=confidence,
                license=pdf_info.get("license"),
                abstract=result.get("abstract"),
                publication_year=result_year,
                authors=result_authors or None,
            )
        )

    return candidates


# ---------------------------------------------------------------------
# Source 3 -- arXiv (by title)
# ---------------------------------------------------------------------

ARXIV_API_URL = "https://export.arxiv.org/api/query"

# arXiv's API requires at least 3 seconds between requests; a bare
# HTTP (port 80) request is also blocked or downgraded on many
# networks, so the endpoint must be HTTPS.
_ARXIV_MIN_INTERVAL = 3.0
_ARXIV_LAST_REQUEST = 0.0


def _arxiv_throttle() -> None:
    global _ARXIV_LAST_REQUEST

    elapsed = time.monotonic() - _ARXIV_LAST_REQUEST

    if elapsed < _ARXIV_MIN_INTERVAL:
        time.sleep(_ARXIV_MIN_INTERVAL - elapsed)

    _ARXIV_LAST_REQUEST = time.monotonic()


def _parse_arxiv_entries(xml_text: str) -> list[str]:
    return re.findall(r"<entry>(.*?)</entry>", xml_text, re.DOTALL)


def _is_arxiv_error_feed(entries: list[str]) -> bool:
    """arXiv returns a single <entry> titled "Error" for rejected queries."""
    if len(entries) != 1:
        return False

    title_match = re.search(r"<title>(.*?)</title>", entries[0], re.DOTALL)
    return bool(title_match and "Error" in title_match.group(1))


def _run_arxiv_query(query: str) -> list[str]:
    _arxiv_throttle()

    response = _get_with_retry(
        ARXIV_API_URL,
        params={"search_query": query, "start": 0, "max_results": 5},
        source="arxiv",
    )

    if response is None or not response.ok:
        logger.debug("[arxiv] query failed: %r", query)
        return []

    entries = _parse_arxiv_entries(response.text)

    if _is_arxiv_error_feed(entries):
        summary_match = re.search(
            r"<summary>(.*?)</summary>",
            entries[0],
            re.DOTALL,
        )
        logger.debug(
            "[arxiv] query rejected for %r: %s",
            query,
            " ".join(summary_match.group(1).split())[:140]
            if summary_match
            else "unknown error",
        )
        return []

    return entries


def _search_arxiv(paper: Paper) -> list[PdfCandidate]:
    if not paper.title:
        return []

    safe_title = re.sub(r'["\\]', "", paper.title).strip()

    entries = _run_arxiv_query(f'ti:"{safe_title}"')

    if not entries:
        tokens = sorted(_title_tokens(paper.title))[:8]
        if tokens:
            loose_query = " AND ".join(f'ti:{token}' for token in tokens)
            logger.debug(
                "[arxiv] exact-phrase query returned nothing, retrying "
                "with loose query: %s", loose_query,
            )
            entries = _run_arxiv_query(loose_query)

    if not entries:
        logger.debug("[arxiv] zero results for title=%r", paper.title)
        return []

    candidates: list[PdfCandidate] = []
    paper_last_names = _extract_author_last_names(paper.author)

    for entry in entries:
        title_match = re.search(r"<title>(.*?)</title>", entry, re.DOTALL)
        id_match = re.search(r"<id>(.*?)</id>", entry, re.DOTALL)
        published_match = re.search(r"<published>(\d{4})", entry)
        summary_match = re.search(r"<summary>(.*?)</summary>", entry, re.DOTALL)
        author_matches = re.findall(
            r"<author>\s*<name>(.*?)</name>", entry, re.DOTALL
        )

        if not id_match:
            continue

        entry_title = (
            " ".join(title_match.group(1).split()) if title_match else None
        )

        entry_year = (
            int(published_match.group(1)) if published_match else None
        )

        entry_abstract = (
            " ".join(summary_match.group(1).split())
            if summary_match
            else None
        )

        entry_authors = [name.strip() for name in author_matches if name.strip()]

        abs_url = id_match.group(1).strip()
        arxiv_id_match = re.search(r"abs/(.+)$", abs_url)
        if not arxiv_id_match:
            continue

        pdf_url = f"https://arxiv.org/pdf/{arxiv_id_match.group(1)}.pdf"

        base_confidence = title_similarity(paper.title, entry_title)
        confidence = _apply_year_adjustment(
            base_confidence, paper.publication_year, entry_year
        )
        confidence = _apply_author_adjustment(
            confidence, paper_last_names, entry_authors
        )

        candidates.append(
            PdfCandidate(
                url=pdf_url,
                source="arxiv",
                title=entry_title,
                confidence=confidence,
                landing_page_url=abs_url,
                abstract=entry_abstract,
                publication_year=entry_year,
                authors=entry_authors or None,
            )
        )

    return candidates


# ---------------------------------------------------------------------
# Source 4 -- OpenAlex (by title)
# ---------------------------------------------------------------------

def _search_openalex(paper: Paper) -> list[PdfCandidate]:
    if not paper.title:
        return []

    response = _get_with_retry(
        "https://api.openalex.org/works",
        params={
            "search": paper.title,
            "per-page": 5,
            "mailto": UNPAYWALL_CONTACT_EMAIL,
        },
        source="openalex",
    )

    if response is None:
        logger.debug("[openalex] no response after retries for title=%r", paper.title)
        return []

    if not response.ok:
        logger.debug(
            "[openalex] HTTP %d for title=%r", response.status_code, paper.title
        )
        return []

    candidates: list[PdfCandidate] = []
    paper_last_names = _extract_author_last_names(paper.author)

    results = response.json().get("results", []) or []
    if not results:
        logger.debug("[openalex] zero results for title=%r", paper.title)

    for result in results:
        oa_location = result.get("best_oa_location") or {}
        pdf_url = oa_location.get("pdf_url")

        if not pdf_url:
            continue

        result_title = result.get("title")
        result_year = result.get("publication_year")

        result_authors = [
            (authorship.get("author") or {}).get("display_name", "")
            for authorship in (result.get("authorships") or [])
            if (authorship.get("author") or {}).get("display_name")
        ]

        # OpenAlex returns the abstract as a word -> position map
        # rather than running text (a copyright-avoidance format);
        # rebuild it into plain text for enrichment purposes.
        result_abstract = _reconstruct_openalex_abstract(
            result.get("abstract_inverted_index")
        )

        base_confidence = title_similarity(paper.title, result_title)
        confidence = _apply_year_adjustment(
            base_confidence, paper.publication_year, result_year
        )
        confidence = _apply_author_adjustment(
            confidence, paper_last_names, result_authors
        )

        candidates.append(
            PdfCandidate(
                url=pdf_url,
                source="openalex",
                title=result_title,
                confidence=confidence,
                landing_page_url=oa_location.get("landing_page_url"),
                license=oa_location.get("license"),
                abstract=result_abstract,
                publication_year=result_year,
                authors=result_authors or None,
            )
        )

    return candidates


# ---------------------------------------------------------------------
# Source 5 (optional) -- Google Scholar via SerpApi
# ---------------------------------------------------------------------
#
# Google Scholar has no public API. Scraping scholar.google.com
# directly is unreliable (CAPTCHAs, IP blocks) and against Google's
# ToS, so this codebase does not do that. SerpApi is a third-party,
# ToS-compliant paid service that proxies Google Scholar search
# results and includes any direct PDF link Scholar shows next to a
# result. This function is a complete no-op unless a SERPAPI_API_KEY
# environment variable is set, so it costs nothing to leave in place.

def _search_google_scholar_via_serpapi(paper: Paper) -> list[PdfCandidate]:
    if not SERPAPI_API_KEY or not paper.title:
        return []

    response = _get_with_retry(
        "https://serpapi.com/search",
        params={
            "engine": "google_scholar",
            "q": paper.title,
            "api_key": SERPAPI_API_KEY,
        },
        source="google_scholar",
    )

    if response is None or not response.ok:
        logger.debug(
            "[google_scholar] SerpApi request failed for title=%r", paper.title
        )
        return []

    candidates: list[PdfCandidate] = []
    paper_last_names = _extract_author_last_names(paper.author)

    for result in response.json().get("organic_results", []) or []:
        pdf_resource = next(
            (
                res.get("link")
                for res in (result.get("resources") or [])
                if (res.get("file_format") or "").upper() == "PDF"
            ),
            None,
        )
        if not pdf_resource:
            continue

        result_title = (result.get("title") or "").strip()

        publication_info = result.get("publication_info", {}) or {}
        result_authors = [
            author.get("name", "")
            for author in (publication_info.get("authors") or [])
            if author.get("name")
        ]

        base_confidence = title_similarity(paper.title, result_title)
        confidence = _apply_author_adjustment(
            base_confidence, paper_last_names, result_authors
        )

        candidates.append(
            PdfCandidate(
                url=pdf_resource,
                source="google_scholar",
                title=result_title or None,
                confidence=confidence,
                landing_page_url=result.get("link"),
                # SerpApi's organic_results snippet is the closest
                # thing to an abstract Scholar exposes -- close enough
                # in spirit but often truncated with an ellipsis, so
                # it's deliberately left out of enrichment rather than
                # risking a half-sentence abstract.
                authors=result_authors or None,
            )
        )

    return candidates


# ---------------------------------------------------------------------
# Public search entry point
# ---------------------------------------------------------------------

# The six sources are independent HTTP lookups, so they run concurrently
# on a small bounded pool instead of one after another. Per-source
# retry/backoff (_get_with_retry) is unchanged -- only the ordering is.
# Worst-case latency is now the slowest source, not the sum of all six.
_SOURCE_SEARCHERS = (
    _search_unpaywall,
    _search_crossref_pdf_links,
    _search_semantic_scholar,
    _search_arxiv,
    _search_openalex,
    _search_google_scholar_via_serpapi,
)

_SOURCE_EXECUTOR = ThreadPoolExecutor(
    max_workers=len(_SOURCE_SEARCHERS),
    thread_name_prefix="pdf-finder",
)


def _search_source(
    searcher,
    paper: Paper,
) -> list[PdfCandidate]:
    """
    Runs one source search without letting its failure cancel the
    others -- a crashed source yields [] instead of failing the whole
    discovery.
    """
    try:
        return searcher(paper)
    except Exception:
        logger.exception(
            "[find_pdf_candidates] source %s crashed for paper id=%s",
            getattr(searcher, "__name__", searcher),
            paper.id,
        )
        return []


def _cache_keys_for(paper: Paper) -> list[str]:
    """
    Identity keys for the result cache. Both keys are written when
    available so a later lookup hits regardless of whether this request
    arrived with a DOI (e.g. preview resolved one via Crossref, the
    upload re-extracts the file and starts without one).
    """
    keys: list[str] = []

    if paper.doi:
        keys.append(f"doi:{_normalize_doi(paper.doi)}")

    if paper.title:
        year = paper.publication_year or ""
        keys.append(
            f"title:{_normalize_title(paper.title)}|{year}"
        )

    return keys


def _cache_get(keys: list[str]) -> list[PdfCandidate] | None:
    if not keys:
        return None

    now = time.monotonic()

    with _RESULT_CACHE_LOCK:
        for key in keys:
            entry = _RESULT_CACHE.get(key)

            if entry is None:
                continue

            expires_at, value = entry

            if expires_at <= now:
                _RESULT_CACHE.pop(key, None)
                continue

            return copy.deepcopy(value)

    return None


def _cache_put(keys: list[str], results: list[PdfCandidate]) -> None:
    if not keys:
        return

    ttl = (
        RESULT_CACHE_TTL_SECONDS
        if results
        else RESULT_CACHE_EMPTY_TTL_SECONDS
    )
    expires_at = time.monotonic() + ttl
    snapshot = copy.deepcopy(results)

    with _RESULT_CACHE_LOCK:
        if len(_RESULT_CACHE) >= RESULT_CACHE_MAX_ENTRIES:
            now = time.monotonic()

            expired = [
                key
                for key, (expiry, _) in _RESULT_CACHE.items()
                if expiry <= now
            ]
            for key in expired:
                _RESULT_CACHE.pop(key, None)

            # dict insertion order: evict oldest entries first
            while len(_RESULT_CACHE) >= RESULT_CACHE_MAX_ENTRIES:
                _RESULT_CACHE.pop(next(iter(_RESULT_CACHE)))

        for key in keys:
            _RESULT_CACHE[key] = (expires_at, snapshot)


def find_pdf_candidates(
    paper: Paper,
    max_results: int = 5,
    min_confidence: float = MIN_CONFIDENCE,
    include_rejected: bool = False,
) -> list[PdfCandidate] | tuple[list[PdfCandidate], list[RejectedCandidate]]:
    """
    Searches Unpaywall, Crossref, Semantic Scholar, arXiv, OpenAlex,
    and (if configured) Google Scholar via SerpApi for a legally
    open-access PDF matching this paper, and returns candidates ranked
    by (title + year + author) confidence (highest first), deduplicated
    by URL. Never downloads anything -- that only happens after the
    user confirms a candidate via download_and_attach_pdf().

    Set include_rejected=True to also get back every candidate that
    was found but scored below min_confidence, each tagged with why --
    useful for figuring out why a particular paper isn't returning
    anything.

    The six sources are queried in parallel (see _SOURCE_EXECUTOR) and
    results are memoized for RESULT_CACHE_TTL_SECONDS under the paper's
    DOI/title, so the preview -> save round-trip only pays for the
    searches once. Calls made with non-default arguments bypass the
    cache.
    """

    cacheable = (
        max_results == 5
        and min_confidence == MIN_CONFIDENCE
        and not include_rejected
    )

    # Look up before the Crossref DOI resolution below: a cached result
    # must not pay for that extra round-trip either.
    if cacheable:
        cached = _cache_get(_cache_keys_for(paper))

        if cached is not None:
            logger.debug(
                "[find_pdf_candidates] cache hit for paper id=%s title=%r",
                paper.id,
                paper.title,
            )
            return cached

    if not paper.doi:
        resolved_doi = _resolve_doi_via_crossref(paper)
        if resolved_doi:
            paper.doi = resolved_doi

    # Fan out: every source runs at once on the bounded pool, in
    # parallel. (Reference managers do the same thing for folder imports --
    # Promise.all over per-file work -- and flags its own serial fetch
    # path with a "TODO: Add some concurrency?".)
    all_candidates: list[PdfCandidate] = []

    try:
        futures = [
            _SOURCE_EXECUTOR.submit(_search_source, searcher, paper)
            for searcher in _SOURCE_SEARCHERS
        ]

    except RuntimeError:
        # The interpreter is shutting down and the pool will not
        # accept new work. Run serially instead of failing outright --
        # a background enrichment finishing during shutdown should
        # still get its results.
        logger.debug(
            "[find_pdf_candidates] executor closed; "
            "running sources serially"
        )

        for searcher in _SOURCE_SEARCHERS:
            all_candidates.extend(_search_source(searcher, paper))

    else:
        for future in futures:
            all_candidates.extend(future.result())

    if not all_candidates:
        logger.debug(
            "[find_pdf_candidates] every source returned zero raw candidates "
            "for paper id=%s title=%r -- check DEBUG logs above per source",
            paper.id, paper.title,
        )

    seen_urls: set[str] = set()
    accepted: list[PdfCandidate] = []
    rejected: list[RejectedCandidate] = []

    for candidate in all_candidates:
        if candidate.url in seen_urls:
            continue
        seen_urls.add(candidate.url)

        if candidate.confidence < min_confidence:
            rejected.append(
                RejectedCandidate(
                    url=candidate.url,
                    source=candidate.source,
                    title=candidate.title,
                    confidence=candidate.confidence,
                    reason=(
                        f"confidence {candidate.confidence:.2f} below "
                        f"threshold {min_confidence:.2f}"
                    ),
                )
            )
            continue

        accepted.append(candidate)

    accepted.sort(key=lambda c: c.confidence, reverse=True)
    rejected.sort(key=lambda c: c.confidence, reverse=True)

    if include_rejected:
        return accepted[:max_results], rejected

    results = accepted[:max_results]

    if cacheable:
        # Keyed AFTER resolution, so the DOI found above is cached too.
        _cache_put(_cache_keys_for(paper), results)

    return results


# ---------------------------------------------------------------------
# DOI-in-text verification (used by download_and_attach_pdf)
# ---------------------------------------------------------------------

def _normalize_doi(doi: str) -> str:
    doi = doi.strip().lower()
    doi = re.sub(r"^https?://(dx\.)?doi\.org/", "", doi)
    return doi


def _pdf_contains_doi(pdf_path: Path, expected_doi: str) -> bool:
    """
    Scans the first few pages of a downloaded PDF's text for the
    paper's known DOI.
    """
    target = _normalize_doi(expected_doi)
    if not target:
        return False

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages[:DOI_SCAN_MAX_PAGES]:
                text = (page.extract_text() or "").lower()
                if target in text:
                    return True
    except Exception as exc:
        logger.debug("[verify] DOI-in-text scan failed: %s", exc)
        return False

    return False


# ---------------------------------------------------------------------
# Download + attach (only called after the user confirms a candidate)
# ---------------------------------------------------------------------

def download_and_attach_pdf(
    paper_id: int,
    url: str,
    expected_title: str | None = None,
    expected_doi: str | None = None,
) -> str:
    """
    Downloads the PDF at `url` and stores it the same way an uploaded
    PDF is stored (storage/papers/{paper_id}.pdf), returning the
    relative stored_path to save on Paper.stored_path.
    """

    try:
        response = safe_get(
            url,
            timeout=REQUEST_TIMEOUT,
            stream=True,
            headers={
                # Some publishers (MDPI included) block generic/bot-looking
                # User-Agent strings with a 403. A browser-shaped UA plus an
                # Accept header gets treated as a normal reader request.
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) "
                    "Chrome/124.0.0.0 Safari/537.36"
                ),
                "Accept": "application/pdf,*/*",
            },
        )
    except UnsafeUrlError as exc:
        raise ValueError(str(exc)) from exc

    except requests.RequestException as exc:
        raise ValueError(f"Could not reach that link: {exc}") from exc

    if not response.ok:
        raise ValueError(
            f"That link returned HTTP {response.status_code}. "
            "The source may be blocking automated downloads -- "
            "try a different candidate or upload the PDF manually."
        )

    content_type = response.headers.get("Content-Type", "").lower()

    tmp_path: Path | None = None

    try:
        with NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp_path = Path(tmp.name)
            total_bytes = 0

            for chunk in response.iter_content(chunk_size=65536):
                if not chunk:
                    continue
                total_bytes += len(chunk)
                if total_bytes > MAX_PDF_BYTES:
                    raise ValueError("The file at that link is too large.")
                tmp.write(chunk)

        is_pdf_header = "pdf" in content_type
        is_pdf_magic = tmp_path.read_bytes()[:5] == b"%PDF-"

        if not (is_pdf_header or is_pdf_magic):
            raise ValueError("That link did not return a PDF file.")

        doi_confirmed = False

        if expected_doi:
            doi_confirmed = _pdf_contains_doi(tmp_path, expected_doi)

        if not doi_confirmed and expected_title:
            try:
                extracted = extract_metadata_from_pdf(str(tmp_path))
                extracted_title = extracted.get("title")
            except Exception as exc:
                logger.debug("[verify] title re-extraction failed: %s", exc)
                extracted_title = None

            if extracted_title:
                match_score = title_similarity(expected_title, extracted_title)

                if match_score < MIN_DOWNLOAD_TITLE_MATCH:
                    raise ValueError(
                        "This PDF doesn't appear to match the paper's title "
                        "-- it may be the wrong paper. Try another candidate "
                        "or upload the PDF manually."
                    )

        return save_paper_file(paper_id=paper_id, source_path=str(tmp_path))

    finally:
        if tmp_path is not None:
            tmp_path.unlink(missing_ok=True)
