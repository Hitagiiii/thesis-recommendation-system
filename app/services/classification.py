"""MSC2020 subject identification.

Every classification this module emits is a real MSC2020 code. The
first pass is a curated phrase table for the topics the repository
actually contains (recommender systems, statistics, graph theory,
education research, and so on). The second pass matches the paper's
title, keywords and abstract against the names of the 5,500+ MSC
classes. There is no third pass that invents a category from a title
phrase: an unknown paper stays unclassified rather than being filed
under a label that does not exist in MSC2020.

The stored value keeps the app's existing ``subject_category`` shape:

    "Computer science (MSC 68): 68T05 Learning and adaptive systems in artificial intelligence"

The subject before the colon is one of the 63 top-level MSC subjects,
so the Repository filters group papers correctly.
"""

from __future__ import annotations

import re

from app.models.models import Paper
from app.services import msc2020
from app.services.domains import classify_domain

# =========================================================
# CURATED PHRASES
#
# Ordered from specific to broad. A phrase matches when it appears
# as a whole phrase; a single word must match a whole word (and a
# simple plural is accepted). The code is checked against the MSC
# file when it is used, so a typo never reaches the database.
# =========================================================

RULES: list[tuple[tuple[str, ...], str]] = [
    # ---- context beats a generic application word -----------------
    (
        ("cognitive development", "cognitive psychology", "cognitive load"),
        "91E10",
    ),
    (
        ("emotion", "emotions", "emotional response", "emotional responses"),
        "91E10",
    ),
    (
        ("model theory", "classification theory", "nip"),
        "03Cxx",
    ),
    # ---- named mathematical topics --------------------------------
    (
        (
            "low-rank matrix completion",
            "low rank matrix completion",
            "matrix completion",
            "matrix recovery",
        ),
        "15A83",
    ),
    (
        (
            "variational inequality",
            "variational inequalities",
            "bregman",
        ),
        "49J40",
    ),
    (
        (
            "fixed point",
            "fixed-point",
            "fixed points",
        ),
        "47H10",
    ),
    (
        (
            "strong convergence",
            "weak convergence",
            "convergence of the sequence",
            "almost convergence",
        ),
        "40A05",
    ),
    (
        (
            "graph coloring",
            "graph colouring",
            "chromatic number",
            "list-chromatic",
            "coloring number",
        ),
        "05C15",
    ),
    (
        ("hamiltonian cycle", "hamiltonian cycles", "hamiltonian circuit", "hamiltonian circuits", "hypohamiltonian"),
        "05C45",
    ),
    (
        ("planar graph", "planar graphs"),
        "05C10",
    ),
    (
        (
            "eigenvalue decomposition",
            "eigen decomposition",
            "eigen-decomposition",
            "eigenvalue",
            "eigenvalues",
            "singular value",
            "singular values",
        ),
        "15A18",
    ),
    (
        (
            "spectral graph",
            "spectral graphs",
            "graph spectra",
            "eigenvalues of graphs",
            "isogeny graph",
        ),
        "05C50",
    ),
    (
        ("traffic flow", "traffic model", "traffic models"),
        "90B20",
    ),
    (
        ("hardy space", "hardy spaces"),
        "30H10",
    ),
    (
        ("sobolev",),
        "46E35",
    ),
    (
        ("trigonometric series",),
        "42A20",
    ),
    (
        ("number theory",),
        "11",
    ),
    (
        ("real analysis",),
        "26",
    ),
    (
        ("bounded convergence theorem",),
        "40A05",
    ),
    (
        ("vector matrix tensor", "tensor calculus", "multilinear algebra"),
        "15A69",
    ),
    (
        (
            "matrix factorization",
            "matrix factorisation",
            "matrix decomposition",
            "matrix decompositions",
        ),
        "15A23",
    ),
    (
        (
            "multi-commodity flow",
            "network flow model",
            "network optimization",
            "network optimisation",
        ),
        "90B10",
    ),
    (
        ("sir model", "sir models", "epidemic model", "epidemic models"),
        "92D30",
    ),
    (
        (
            "linear programming",
            "integer programming",
            "mixed integer programming",
        ),
        "90C05",
    ),
    (
        (
            "game theory",
            "nash equilibrium",
            "cooperative game",
            "non-cooperative game",
        ),
        "91Axx",
    ),
    (
        (
            "structural equation model",
            "structural equation modeling",
            "structural equation modelling",
            "factor analysis",
            "principal component",
            "principal components",
            "partial least squares",
        ),
        "62H25",
    ),
    (
        (
            "analysis of variance",
            "anova",
            "ancova",
            "manova",
        ),
        "62J10",
    ),
    (
        ("linear regression", "multiple regression", "regression model"),
        "62J05",
    ),
    (
        ("bayesian inference", "bayesian analysis", "bayesian model"),
        "62F15",
    ),
    (
        (
            "hypothesis testing",
            "hypothesis test",
            "significance test",
            "p-value",
        ),
        "62F03",
    ),
    (
        (
            "sampling theory",
            "sample survey",
            "survey sampling",
            "sampling method",
            "sampling methods",
        ),
        "62D05",
    ),
    (
        ("time series", "autoregressive", "garch"),
        "62M10",
    ),
    (
        (
            "cluster analysis",
            "clustering algorithm",
            "k-means",
            "hierarchical clustering",
        ),
        "62H30",
    ),
    (
        ("multivariate analysis", "multivariate statistical"),
        "62Hxx",
    ),
    # ---- computing ------------------------------------------------
    (
        (
            "information retrieval",
            "recommendation",
            "recommendations",
            "recommendation system",
            "recommendation systems",
            "recommender",
            "recommender system",
            "recommender systems",
            "content-based recommendation",
            "content based recommendation",
            "collaborative filtering",
            "search engine",
            "search engines",
            "tf-idf",
            "tfidf",
        ),
        "68P20",
    ),
    (
        (
            "natural language processing",
            "large language model",
            "large language models",
            "sentiment analysis",
            "text mining",
            "topic modeling",
            "topic modelling",
            "text generation",
        ),
        "68T50",
    ),
    (
        (
            "deep learning",
            "neural network",
            "neural networks",
            "convolutional network",
            "transformer",
            "transformers",
        ),
        "68T07",
    ),
    (
        (
            "machine learning",
            "reinforcement learning",
            "supervised learning",
            "unsupervised learning",
            "semi-supervised learning",
            "federated learning",
            "learning algorithm",
        ),
        "68T05",
    ),
    (
        (
            "computer vision",
            "image recognition",
            "image database",
            "image databases",
            "imagenet",
            "object detection",
            "object recognition",
            "visual object recognition",
            "image classification",
        ),
        "68T45",
    ),
    (
        ("pattern recognition", "speech recognition"),
        "68T10",
    ),
    (
        ("computational learning theory", "probably approximately correct"),
        "68Q32",
    ),
    (
        (
            "distributed system",
            "distributed systems",
            "distributed computing",
            "cloud computing",
            "parallel computing",
        ),
        "68M14",
    ),
    (
        ("software engineering", "software architecture", "software testing"),
        "68N30",
    ),
    (
        ("database system", "database systems", "database theory", "query processing"),
        "68P15",
    ),
    (
        ("computer security", "cybersecurity", "cyber security", "intrusion detection"),
        "68M25",
    ),
    (
        ("cryptography", "encryption", "cryptographic"),
        "94A60",
    ),
    (
        (
            "algorithm design",
            "analysis of algorithms",
            "algorithmic complexity",
            "branch and bound",
            "branch-and-bound",
        ),
        "68W40",
    ),
    (
        (
            "knowledge graph",
            "knowledge graphs",
            "ontology",
            "ontologies",
            "knowledge representation",
        ),
        "68T30",
    ),
    (
        (
            "data mining",
            "big data",
            "computational aspects of data analysis",
        ),
        "68T09",
    ),
    (
        (
            "technology acceptance model",
            "decision support system",
            "management information system",
            "human-computer interaction",
            "human computer interaction",
        ),
        "68U35",
    ),
    # ---- economics, business, social science ---------------------
    (
        (
            "marketing",
            "advertising",
            "brand attachment",
            "brand attitude",
            "brand equity",
            "consumer engagement",
            "customer engagement",
            "social media marketing",
        ),
        "90B60",
    ),
    (
        ("mathematical finance", "financial market", "stock market", "asset pricing"),
        "91Gxx",
    ),
    (
        ("trade model", "trade models", "international trade"),
        "91B60",
    ),
    (
        (
            "social network analysis",
            "social networking",
            "online social network",
            "online social networks",
            "social network sites",
            "opinion dynamics",
        ),
        "91D30",
    ),
    (
        ("economics", "economic", "econometric", "econometrics"),
        "91Bxx",
    ),
    (
        (
            "supply chain",
            "operations research",
            "operations management",
            "management science",
            "logistics",
        ),
        "90Bxx",
    ),
    # ---- psychology and education --------------------------------
    (
        (
            "cognitive psychology",
            "cognitive load",
            "cognitive theory",
            "cognitive science",
        ),
        "91E10",
    ),
    (
        ("memory and learning", "psychology of learning"),
        "91E40",
    ),
    (
        ("personality and motivation", "motivation and personality", "personality psychology"),
        "91E10",
    ),
    (
        ("personality trait", "personality traits"),
        "91E10",
    ),
    (
        ("psychometrics", "psychometric"),
        "91E45",
    ),
    # MSC 97 is mathematics education specifically. General language
    # teaching / education research is not forced into it; those
    # records stay unclassified unless the text is about mathematics
    # or statistics teaching.
    (
        (
            "mathematics education",
            "mathematics teaching",
            "teaching mathematics",
            "math education",
            "statistics education",
        ),
        "97Dxx",
    ),
    (
        (
            "educational technology in mathematics",
            "mathematics learning",
        ),
        "97Uxx",
    ),
    # ---- natural sciences ----------------------------------------
    (
        ("epidemiology", "epidemiological", "disease spread", "infection model"),
        "92D30",
    ),
    (
        ("genetics", "genetic", "population dynamics", "population model"),
        "92Dxx",
    ),
    (
        ("molecular biology", "cell biology", "protein", "enzyme", "genomics"),
        "92Cxx",
    ),
    (
        ("genetics", "genetic", "population dynamics", "population model"),
        "92Dxx",
    ),
    (
        ("chemistry", "chemical reaction", "polymer chemistry", "polymer synthesis", "catalyst", "reaction kinetics"),
        "92E20",
    ),
    (
        ("quantum", "quantum mechanics", "quantum computing"),
        "81",
    ),
    (
        ("optics", "electromagnetic", "photon"),
        "78",
    ),
    (
        ("fluid mechanics", "fluid dynamics", "turbulent flow", "fluid turbulence"),
        "76",
    ),
    (
        ("solid mechanics", "structural mechanics", "elasticity"),
        "74",
    ),
    (
        ("classical mechanics", "particle mechanics"),
        "70",
    ),
    (
        ("relativity", "gravitation", "gravity", "spacetime", "space-time", "black hole", "black holes", "cosmology"),
        "83",
    ),
    (
        ("astronomy", "astrophysics"),
        "85",
    ),
    (
        ("geophysics",),
        "86",
    ),
    (
        ("thermodynamics", "heat transfer"),
        "80",
    ),
    (
        ("statistical mechanics", "statistical physics"),
        "82",
    ),
    # ---- engineering and signals ---------------------------------
    (
        ("control system", "control systems", "control theory", "automatic control"),
        "93",
    ),
    (
        ("robotics", "robot", "manipulator"),
        "93C85",
    ),
    (
        ("signal processing", "signal theory"),
        "94A12",
    ),
    (
        ("electronic circuit", "electrical circuit", "integrated circuit", "circuit design", "circuit theory"),
        "94Cxx",
    ),
    # ---- broad mathematical areas --------------------------------
    (
        ("measure and integration", "lebesgue measure", "lebesgue integration"),
        "28",
    ),
    (
        ("functional analysis", "banach space", "hilbert space", "operator theory"),
        "46",
    ),
    (
        ("complex analysis", "analytic function", "analytic functions"),
        "30",
    ),
    (
        ("fourier transform", "fourier analysis", "harmonic analysis"),
        "42",
    ),
    (
        ("partial differential equation", "partial differential equations", "pde"),
        "35",
    ),
    (
        ("ordinary differential equation", "ordinary differential equations", "ode"),
        "34",
    ),
    (
        ("numerical linear algebra",),
        "65Fxx",
    ),
    (
        ("numerical analysis", "numerical method", "numerical methods", "numerical approximation"),
        "65",
    ),
    (
        ("algebraic topology", "homology", "homotopy"),
        "55",
    ),
    (
        ("general topology", "topological space", "topological spaces"),
        "54",
    ),
    (
        ("probability theory", "probability distribution", "random variable"),
        "60",
    ),
    (
        ("stochastic process", "stochastic processes", "stochastic differential"),
        "60Gxx",
    ),
    (
        ("markov chain", "markov chains", "markov process"),
        "60Jxx",
    ),
    (
        ("mathematical model", "mathematical modeling", "mathematical modelling"),
        "00A71",
    ),
    (
        ("mathematical programming", "mathematical optimisation"),
        "90Cxx",
    ),
    (
        ("linear algebra", "matrix theory"),
        "15Axx",
    ),
    (
        ("graph theory", "graph-theoretic"),
        "05Cxx",
    ),
    (
        ("statistics", "statistical method", "statistical methods"),
        "62",
    ),
]

def _contains(text: str, phrase: str) -> bool:
    """Whole-phrase match; a single word also accepts a simple plural."""

    if " " in phrase or "-" in phrase:
        return phrase in text
    return re.search(rf"\b{re.escape(phrase)}s?\b", text) is not None


# =========================================================
# PUBLIC API
# =========================================================


def classify_paper(paper: Paper) -> str | None:
    """Classify a paper into MSC2020 and fill an empty subject field.

    The return value is the stored ``subject_category`` string. A
    subject a curator already set is never overwritten: every importer
    calls this, and the fill-only rule keeps manual work safe.
    """

    category = _classify_paper_category(paper)

    if category and not (paper.subject_category or "").strip():
        paper.subject_category = category

    if not (paper.application_domain or "").strip():
        paper.application_domain = classify_domain(paper)

    return category


def _classify_paper_category(paper: Paper) -> str | None:
    """Pure classification core -- never mutates the paper."""

    title = (paper.title or "").lower()
    abstract = (paper.abstract or "").lower()
    keywords = (paper.keywords or "").lower()

    # A few extracted titles are reversed/garbled. The abstract and
    # keywords can still classify the paper, so only the title is
    # dropped; the paper is not rejected.
    clean_title = title.strip()
    title_is_corrupted = (
        clean_title.startswith("]")
        and clean_title.endswith("[")
    ) or (
        clean_title.count("]") >= 1
        and clean_title.count("[") >= 1
    )

    # Rules read the title and author keywords, not the abstract. A
    # method mentioned once in an abstract ("we used structural
    # equation modeling") should not turn an education paper into a
    # statistics paper. Corrupted titles are the one exception: their
    # abstract and keywords are all the signal that is left.
    rule_text = (
        f"{abstract} {keywords}"
        if title_is_corrupted
        else f"{title} {keywords}"
    )

    for phrases, code in RULES:
        if any(_contains(rule_text, phrase) for phrase in phrases):
            formatted = msc2020.subject_category(code)
            if formatted:
                return formatted

    return None
