"""Application-domain identification.

MSC2020 answers "which mathematics?" It deliberately has no honest slot
for general education, language teaching, or qualitative consumer
research. This module adds a second, broad facet so every record has a
home, while ``subject_category`` keeps the MSC2020 code.

The domain is independent of the MSC class. A paper can be
``Computer science (MSC 68): 68T05 ...`` and ``Education`` (an
educational-technology study), or ``Statistics (MSC 62): 62H25 ...``
and ``Business and Marketing`` (a consumer survey using SEM).

Rules are ordered from specific to broad and scored by where the
phrase appears: title (3), author keywords (2), abstract (1). A
paper's MSC top-level subject adds a small base score, so an MSC
classification is a useful prior but a strong application phrase can
override it.
"""

from __future__ import annotations

import re

from app.models.models import Paper

DOMAINS: list[str] = [
    "Computer Science",
    "Mathematics",
    "Statistics",
    "Operations Research",
    "Information Systems",
    "Engineering",
    "Physics",
    "Chemistry",
    "Biology",
    "Health and Medicine",
    "Economics and Finance",
    "Business and Marketing",
    "Psychology",
    "Education",
    "Language and Communication",
    "Social Sciences",
    "Other",
]

# Keywords are matched as whole words (a simple plural is accepted) or
# as whole phrases. The list is intentionally about the paper's
# application area, not its method.
DOMAIN_KEYWORDS: dict[str, tuple[str, ...]] = {
    "Education": (
        "education", "educational", "teaching", "teacher", "teachers",
        "student", "students", "curriculum", "pedagogy", "classroom",
        "school", "schools", "university", "universities", "higher education",
        "e-learning", "blended learning", "distance education",
        "online learning", "mooc", "instruction", "assessment",
        "learning environment", "learning experience", "learner", "learners",
        "course", "course design", "instructional design",
    ),
    "Language and Communication": (
        "language", "languages", "linguistic", "linguistics", "english",
        "writing", "reading", "literacy", "communication", "media",
        "journalism", "discourse", "translation", "bilingual", "speaking",
        "listening", "vocabulary", "grammar",
    ),
    "Business and Marketing": (
        "marketing", "advertising", "brand", "brands", "consumer",
        "consumers", "customer", "customers", "retail", "purchase",
        "purchasing", "sales", "business", "entrepreneur", "entrepreneurship",
        "management", "managerial", "organizational", "organisation",
        "organization", "corporate", "supply chain", "logistics",
        "service quality", "e-commerce", "commerce", "influencer",
        "influencers", "word-of-mouth", "word of mouth", "endorsement",
        "celebrity endorsement", "brand community", "brand communities",
    ),
    "Psychology": (
        "psychology", "psychological", "cognitive", "emotion", "emotions",
        "emotional", "personality", "motivation", "self-efficacy", "attitude",
        "attitudes", "behavior", "behaviour", "well-being", "wellbeing",
        "mental", "satisfaction", "perception", "anxiety", "stress",
        "engagement", "self-esteem", "coping", "mindfulness",
    ),
    "Economics and Finance": (
        "economics", "economic", "finance", "financial", "market",
        "markets", "trade", "inflation", "pricing", "investment", "stock",
        "banking", "monetary", "fiscal", "gdp", "income", "revenue",
        "microeconomics", "macroeconomics", "econometrics",
    ),
    "Statistics": (
        "statistics", "statistical", "regression", "structural equation",
        "factor analysis", "anova", "hypothesis testing", "sampling",
        "survey methodology", "bayesian", "multivariate", "psychometrics",
        "measurement model", "reliability", "validity",
    ),
    "Computer Science": (
        "computer", "computing", "software", "algorithm", "algorithms",
        "database", "databases", "network", "networks",
        "artificial intelligence", "machine learning", "deep learning",
        "neural", "data mining", "information retrieval",
        "natural language", "computer vision", "cybersecurity",
        "cloud computing", "programming", "recommender", "recommendation",
        "data science", "big data", "internet of things", "dataset",
        "datasets", "benchmark", "object category", "object categories",
    ),
    "Mathematics": (
        "mathematics", "mathematical", "theorem", "proof", "algebra",
        "graph theory", "topology", "probability", "differential equation",
        "differential equations", "numerical analysis", "geometry",
        "number theory", "optimization", "optimisation", "calculus",
        "o-minimal", "maximal operator", "real closed field",
        "real closed fields", "lp spaces", "banach", "hilbert",
    ),
    "Operations Research": (
        "operations research", "optimization", "optimisation",
        "linear programming", "integer programming", "scheduling",
        "queueing", "logistics", "supply chain", "decision analysis",
        "transportation", "inventory", "network flow", "multi-commodity",
    ),
    "Information Systems": (
        "information system", "information systems",
        "management information system", "technology acceptance",
        "e-government", "erp", "decision support", "human-computer interaction",
        "human computer interaction", "digital transformation", "ict",
        "information technology",
    ),
    "Health and Medicine": (
        "health", "medical", "medicine", "clinical", "patient", "patients",
        "disease", "diseases", "epidemiology", "epidemiological", "hospital",
        "nursing", "treatment", "diagnosis", "public health", "covid",
        "pandemic", "mental health",
    ),
    "Biology": (
        "biology", "biological", "gene", "genes", "genetic", "genetics",
        "protein", "proteins", "enzyme", "ecology", "ecological",
        "organism", "organisms", "biological evolution",
        "evolutionary biology", "cell", "cells", "molecular",
    ),
    "Chemistry": (
        "chemistry", "chemical", "molecule", "molecules", "polymer",
        "catalyst", "reaction kinetics", "compound", "compounds",
    ),
    "Physics": (
        "physics", "physical science", "quantum", "relativity", "gravitation",
        "gravity", "spacetime", "space-time", "optics", "thermodynamics",
        "particle", "particles", "astrophysics", "astronomy", "cosmology",
        "fluid dynamics", "electromagnetic", "glassy", "granular",
        "fermi liquid", "vibrational modes",
    ),
    "Engineering": (
        "engineering", "mechanical", "electrical", "civil", "structural",
        "control system", "control systems", "robotics", "robot",
        "signal processing", "electronic circuit", "electrical circuit",
        "circuit design", "manufacturing",
        "materials", "aerospace",
    ),
    "Social Sciences": (
        "social", "society", "sociology", "sociological", "policy",
        "governance", "community", "communities", "gender", "inequality",
        "migration", "culture", "cultural", "political", "politics", "law",
        "public administration", "social network", "social networks",
    ),
}

# MSC top-level code -> broad domain. The concrete class refines 91/92.
MSC_TOP_DOMAIN: dict[str, str] = {
    "00": "Other",
    "01": "Other",
    "03": "Mathematics",
    "05": "Mathematics",
    "06": "Mathematics",
    "08": "Mathematics",
    "11": "Mathematics",
    "12": "Mathematics",
    "13": "Mathematics",
    "14": "Mathematics",
    "15": "Mathematics",
    "16": "Mathematics",
    "17": "Mathematics",
    "18": "Mathematics",
    "19": "Mathematics",
    "20": "Mathematics",
    "22": "Mathematics",
    "26": "Mathematics",
    "28": "Mathematics",
    "30": "Mathematics",
    "31": "Mathematics",
    "32": "Mathematics",
    "33": "Mathematics",
    "34": "Mathematics",
    "35": "Mathematics",
    "37": "Mathematics",
    "39": "Mathematics",
    "40": "Mathematics",
    "41": "Mathematics",
    "42": "Mathematics",
    "43": "Mathematics",
    "44": "Mathematics",
    "45": "Mathematics",
    "46": "Mathematics",
    "47": "Mathematics",
    "49": "Mathematics",
    "51": "Mathematics",
    "52": "Mathematics",
    "53": "Mathematics",
    "54": "Mathematics",
    "55": "Mathematics",
    "57": "Mathematics",
    "58": "Mathematics",
    "60": "Mathematics",
    "62": "Statistics",
    "65": "Mathematics",
    "68": "Computer Science",
    "70": "Engineering",
    "74": "Engineering",
    "76": "Engineering",
    "78": "Physics",
    "80": "Physics",
    "81": "Physics",
    "82": "Physics",
    "83": "Physics",
    "85": "Physics",
    "86": "Physics",
    "90": "Operations Research",
    "91": "Economics and Finance",
    "92": "Biology",
    "93": "Engineering",
    "94": "Engineering",
    "97": "Education",
}

_MSC_SUBJECT = re.compile(r"\(MSC (\d{2})\)")
_WORD = re.compile(r"[a-z0-9]+")


def _contains(text: str, phrase: str) -> bool:
    if " " in phrase or "-" in phrase:
        return phrase in text
    return re.search(rf"\b{re.escape(phrase)}s?\b", text) is not None


def _domain_from_msc(subject_category: str | None) -> str | None:
    if not subject_category:
        return None

    match = _MSC_SUBJECT.search(subject_category)
    if not match:
        return None

    top = match.group(1)
    category = (
        subject_category.split(":", 1)[1].strip()
        if ":" in subject_category
        else ""
    )

    if top == "90":
        if category.startswith("90B60"):
            return "Business and Marketing"
        return "Operations Research"

    if top == "91":
        if category.startswith("91E"):
            return "Psychology"
        if category.startswith("91D"):
            return "Social Sciences"
        if category.startswith("91G") or category.startswith("91B"):
            return "Economics and Finance"
        return "Economics and Finance"

    if top == "92":
        if category.startswith("92C"):
            return "Health and Medicine"
        return "Biology"

    if top == "94":
        return "Computer Science"

    return MSC_TOP_DOMAIN.get(top)


def classify_domain(paper: Paper) -> str:
    """Return the broad application domain for a paper.

    A score of 0 means no evidence; the result is then ``"Other"``.
    Domain classification never returns None: the facet exists so every
    record has a broad home.
    """

    title = (paper.title or "").lower()
    keywords = (paper.keywords or "").lower()
    abstract = (paper.abstract or "").lower()

    fields = (
        (title, 3.0),
        (keywords, 2.0),
        (abstract, 1.0),
    )

    scores: dict[str, float] = {}

    msc_domain = _domain_from_msc(paper.subject_category)
    if msc_domain:
        scores[msc_domain] = scores.get(msc_domain, 0.0) + 4.0

    for domain, phrases in DOMAIN_KEYWORDS.items():
        score = 0.0

        for phrase in phrases:
            for text, weight in fields:
                if _contains(text, phrase):
                    score += weight

        if score:
            scores[domain] = scores.get(domain, 0.0) + score

    if not scores:
        return "Other"

    # Highest score wins; ties keep the DOMAINS order (specific fields
    # first, Other last).
    return max(
        scores,
        key=lambda domain: (scores[domain], -DOMAINS.index(domain)),
    )
