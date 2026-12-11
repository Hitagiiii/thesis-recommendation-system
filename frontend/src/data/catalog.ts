/* ============================================================
   REPOSITORY CATALOG — fallback values
   The live /api/catalog response is the source of truth. These
   constants only paint the filters before the request resolves (or
   if the backend is offline). They mirror the MSC2020 seed in
   app/services/catalog.py: 63 top-level subjects and the classes the
   classifier uses most often.
   ============================================================ */

export const SUBJECTS = [
  "General and overarching topics; collections (MSC 00)",
  "History and biography (MSC 01)",
  "Mathematical logic and foundations (MSC 03)",
  "Combinatorics (MSC 05)",
  "Order, lattices, ordered algebraic structures (MSC 06)",
  "General algebraic systems (MSC 08)",
  "Number theory (MSC 11)",
  "Field theory and polynomials (MSC 12)",
  "Commutative algebra (MSC 13)",
  "Algebraic geometry (MSC 14)",
  "Linear and multilinear algebra; matrix theory (MSC 15)",
  "Associative rings and algebras (MSC 16)",
  "Nonassociative rings and algebras (MSC 17)",
  "Category theory; homological algebra (MSC 18)",
  "K-theory (MSC 19)",
  "Group theory and generalizations (MSC 20)",
  "Topological groups, Lie groups (MSC 22)",
  "Real functions (MSC 26)",
  "Measure and integration (MSC 28)",
  "Functions of a complex variable (MSC 30)",
  "Potential theory (MSC 31)",
  "Several complex variables and analytic spaces (MSC 32)",
  "Special functions (MSC 33)",
  "Ordinary differential equations (MSC 34)",
  "Partial differential equations (MSC 35)",
  "Dynamical systems and ergodic theory (MSC 37)",
  "Difference and functional equations (MSC 39)",
  "Sequences, series, summability (MSC 40)",
  "Approximations and expansions (MSC 41)",
  "Harmonic analysis on Euclidean spaces (MSC 42)",
  "Abstract harmonic analysis (MSC 43)",
  "Integral transforms, operational calculus (MSC 44)",
  "Integral equations (MSC 45)",
  "Functional analysis (MSC 46)",
  "Operator theory (MSC 47)",
  "Calculus of variations and optimal control; optimization (MSC 49)",
  "Geometry (MSC 51)",
  "Convex and discrete geometry (MSC 52)",
  "Differential geometry (MSC 53)",
  "General topology (MSC 54)",
  "Algebraic topology (MSC 55)",
  "Manifolds and cell complexes (MSC 57)",
  "Global analysis, analysis on manifolds (MSC 58)",
  "Probability theory and stochastic processes (MSC 60)",
  "Statistics (MSC 62)",
  "Numerical analysis (MSC 65)",
  "Computer science (MSC 68)",
  "Mechanics of particles and systems (MSC 70)",
  "Mechanics of deformable solids (MSC 74)",
  "Fluid mechanics (MSC 76)",
  "Optics, electromagnetic theory (MSC 78)",
  "Classical thermodynamics, heat transfer (MSC 80)",
  "Quantum theory (MSC 81)",
  "Statistical mechanics, structure of matter (MSC 82)",
  "Relativity and gravitational theory (MSC 83)",
  "Astronomy and astrophysics (MSC 85)",
  "Geophysics (MSC 86)",
  "Operations research, mathematical programming (MSC 90)",
  "Game theory, economics, finance, and other social and behavioral sciences (MSC 91)",
  "Biology and other natural sciences (MSC 92)",
  "Systems theory; control (MSC 93)",
  "Information and communication theory, circuits (MSC 94)",
  "Mathematics education (MSC 97)",
] as const;

export const CATEGORIES = [
  "68T05 Learning and adaptive systems in artificial intelligence",
  "68T07 Artificial neural networks and deep learning",
  "68T50 Natural language processing",
  "68P20 Information storage and retrieval of data",
  "68P15 Database theory",
  "68U35 Computing methodologies for information systems (hypertext navigation, interfaces, decision support, etc.)",
  "62J05 Linear regression; mixed models",
  "62H25 Factor analysis and principal components; correspondence analysis",
  "05Cxx Graph theory",
  "15A83 Matrix completion problems",
  "90B60 Marketing, advertising",
  "91D30 Social networks; opinion dynamics",
  "97Dxx Education and instruction in mathematics",
] as const;

export const DOCUMENT_TYPES = [
  "Journal Article",
  "Conference Paper",
  "Thesis",
  "Technical Report",
] as const;

/** Broad application areas, independent of MSC2020. */
export const DOMAINS = [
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
] as const;

export const DOMAIN_FILTERS = ["All Domains", ...DOMAINS] as const;

/** Filter lists include an "All …" sentinel as the first option. */
export const SUBJECT_FILTERS = ["All Subjects", ...SUBJECTS] as const;
export const CATEGORY_FILTERS = ["All Categories", ...CATEGORIES] as const;
export const DOCUMENT_TYPE_FILTERS = ["All", ...DOCUMENT_TYPES] as const;
