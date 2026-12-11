/**
 * THE RESEARCH JOURNEY — the course curriculum.
 *
 * The course teaches the reference-manager workflow, practiced
 * against Re:Search's own screens and rules. Conventional reference-manager
 * terms are used for orientation (full library, collections, details, cite); every
 * hands-on step names the Re:Search equivalent and stays inside what
 * this prototype actually does. Boundaries (no word-processor add-in, no
 * sync, no PDF highlights) are stated in the relevant wrap-ups.
 *
 * One course per topic. Every course has the same five stages:
 * concept → demo → simulation → quiz → wrap-up. The last course is
 * the end-to-end capstone.
 */

export type JourneyLevel = "Foundation" | "Core" | "Advanced" | "Capstone";
export type JourneyStageId = "concept" | "demo" | "simulation" | "quiz" | "wrap";

export interface JourneyMapping {
  familiar: string;
  research: string;
  /** True when this prototype has no direct equivalent. */
  boundary?: boolean;
}

export interface JourneyBullet {
  title: string;
  body: string;
}

export interface JourneyDemoStep {
  /** A screenshot id from src/pages/walkthrough/shots.ts. */
  shotId: string;
  title: string;
  caption: string;
}

export interface JourneyQuizQuestion {
  id: string;
  prompt: string;
  options: { id: string; text: string }[];
  correct: string;
  explanation: string;
}

export interface SimulationOption {
  id: string;
  text: string;
  detail?: string;
}

export type JourneySimulation =
  | {
      kind: "choice";
      title: string;
      scenario: string;
      prompt: string;
      options: SimulationOption[];
      correct: string;
      explanation: string;
      hint?: string;
    }
  | {
      kind: "multi";
      title: string;
      scenario: string;
      prompt: string;
      options: SimulationOption[];
      correct: string[];
      explanation: string;
      hint?: string;
    }
  | {
      kind: "classify";
      title: string;
      scenario: string;
      prompt: string;
      categories: { id: string; label: string }[];
      items: { id: string; text: string; category: string }[];
      explanation: string;
      hint?: string;
    }
  | {
      kind: "sequence";
      title: string;
      scenario: string;
      prompt: string;
      /** Display order, deliberately scrambled. */
      steps: { id: string; text: string; detail?: string }[];
      correctOrder: string[];
      explanation: string;
      hint?: string;
    };

export interface JourneyCourse {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  summary: string;
  duration: string;
  level: JourneyLevel;
  tags: string[];
  /** Measurable outcomes for this course. */
  objectives: string[];
  /** What the learner should already be able to do. */
  prerequisite: string;
  /** Index in JOURNEY_LOOP to highlight, or null for the whole loop. */
  loopStep: number | null;
  concept: {
    lead: string;
    bullets: JourneyBullet[];
    mapping: JourneyMapping[];
    familiarHabit: string;
    researchMove: string;
  };
  demo: {
    intro: string;
    /** A route into the live application for the same screen. */
    livePath: string;
    liveLabel: string;
    steps: JourneyDemoStep[];
  };
  simulation: JourneySimulation;
  quiz: JourneyQuizQuestion[];
  wrap: {
    takeaways: string[];
    checklist: string[];
    /** A concrete, observable "you can now..." check. */
    successCheck: string;
    nextPractice: string;
    researchNext: string;
    boundary?: string;
  };
}

export const JOURNEY_LOOP = [
  "Ask",
  "Capture",
  "Check",
  "Organize",
  "Read",
  "Discover",
  "Cite",
] as const;

export const JOURNEY_STAGES: {
  id: JourneyStageId;
  label: string;
  short: string;
  description: string;
}[] = [
  {
    id: "concept",
    label: "Concept",
    short: "Concept",
    description: "The conventional term and its Re:Search equivalent.",
  },
  {
    id: "demo",
    label: "Demo",
    short: "Demo",
    description: "A short screenshot walkthrough of the real screens.",
  },
  {
    id: "simulation",
    label: "Simulation",
    short: "Simulation",
    description: "A safe exercise with no real library changes.",
  },
  {
    id: "quiz",
    label: "Quiz",
    short: "Quiz",
    description: "Three to five questions with explanations.",
  },
  {
    id: "wrap",
    label: "Wrap-up",
    short: "Wrap-up",
    description: "What to keep, what to try next, and where the prototype stops.",
  },
];

export const JOURNEY_COURSES: JourneyCourse[] = [
  /* ============================================================
     1 — FOUNDATION
     ============================================================ */
  {
    id: "research-library-mindset",
    number: 1,
    title: "The research library mindset",
    subtitle: "Why every thesis needs one library, not forty downloads.",
    summary:
      "See what a reference manager stores, what a conventional manager calls it, and how the rest of the journey builds on one record.",
    duration: "8 min",
    level: "Foundation",

    objectives: [
      "Explain the difference between a folder of PDFs and a reference library.",
      "Name the four parts of a record that every later step depends on.",
      "Describe the ask → capture → check → organize → read → discover → cite loop.",
    ],
    prerequisite:
      "No prior reference-manager experience is needed.",    tags: ["Library", "Reference basics", "Research loop"],
    loopStep: 0,
    concept: {
      lead:
        "A thesis is built from other people's work. A reference manager is the one place where the sources, the metadata, the notes, and the citations live. A conventional manager calls that place the library; Re:Search calls it the Repository. The name is different, the job is the same.",
      bullets: [
        {
          title: "One source, one record",
          body:
            "A paper's title, authors, year, venue, DOI, abstract, keywords, and file live together. A folder of PDFs is a pile of files; a library is a set of records.",
        },
        {
          title: "Reuse beats retyping",
          body:
            "Search, folders, recommendations, and citations all read the same record. Fix it once and every later step improves.",
        },
        {
          title: "The loop repeats",
          body:
            "Ask, capture, check, organize, read, discover, cite. Every chapter of the thesis runs the same loop at a different scale.",
        },
      ],
      mapping: [
        { familiar: "Full library", research: "Repository" },
        { familiar: "Collection", research: "Folder in My Library" },
        { familiar: "Details panel", research: "Inspector → Details" },
        { familiar: "Citation plugin", research: "Copy as → Formatted citation" },
      ],
      familiarHabit:
        "In a conventional reference manager, a source is added once to the full library; collections are views over that one record, not copies of it.",
      researchMove:
        "Before importing anything, decide what the library is for: the thesis core, the reading pile, and the evidence you will actually cite.",
    },
    demo: {
      intro:
        "Follow one paper from the home search to the inspector. Notice that the record — not the PDF file — is what every screen keeps returning to.",
      livePath: "/home",
      liveLabel: "Open the home page",
      steps: [
        {
          shotId: "home-researcher",
          title: "Start from the question",
          caption:
            "The home search sends a topic straight into the Recommend scope. The journey starts with a question, not with a folder.",
        },
        {
          shotId: "repository",
          title: "One library, three panes",
          caption:
            "Filters on the left, the paper table in the middle, the inspector on the right. The Repository is the single library.",
        },
        {
          shotId: "repository-inspector",
          title: "A record is more than a PDF",
          caption:
            "The inspector shows metadata, the abstract, a notes tab, the PDF, and similar papers. All of it hangs off the same record.",
        },
      ],
    },
    simulation: {
      kind: "choice",
      title: "The first move",
      scenario:
        "You have 60 PDFs in Downloads, a folder of citation files, and a half-written literature review. You have one afternoon to get organized.",
      prompt: "What is the strongest first move?",
      options: [
        {
          id: "rename",
          text: "Rename every PDF by hand, then start a new folder for the thesis.",
        },
        {
          id: "import",
          text: "Import the files into one library, then use the review and duplicate checks before writing.",
        },
        {
          id: "delete",
          text: "Delete everything you have not cited yet and download it again later.",
        },
        {
          id: "write",
          text: "Start writing the review and add references when you remember them.",
        },
      ],
      correct: "import",
      explanation:
        "Import first so the system can extract metadata and compare records. The review form, the duplicate check, and the recommendation index all need the library to exist before they can help. Renaming and deleting are sorting before you have a record to sort.",
      hint: "The reference manager's advantage starts when the sources become records, not files.",
    },
    quiz: [
      {
        id: "q1",
        prompt: "What does a reference manager reuse across the whole research journey?",
        options: [
          { id: "a", text: "The PDF file name" },
          { id: "b", text: "The paper record" },
          { id: "c", text: "A desktop folder" },
          { id: "d", text: "A citation string" },
        ],
        correct: "b",
        explanation:
          "Metadata, notes, folders, recommendations, and citations all point at the same record.",
      },
      {
        id: "q2",
        prompt: "Which job is not part of the library?",
        options: [
          { id: "a", text: "Storing metadata" },
          { id: "b", text: "Keeping reading notes" },
          { id: "c", text: "Writing the thesis for you" },
          { id: "d", text: "Generating citations" },
        ],
        correct: "c",
        explanation:
          "The library organizes evidence. The argument, the prose, and the interpretation remain yours.",
      },
      {
        id: "q3",
        prompt: "In Re:Search, what is My Library?",
        options: [
          { id: "a", text: "The full repository" },
          { id: "b", text: "A working shortlist of saved papers" },
          { id: "c", text: "A folder on the desktop" },
          { id: "d", text: "The Arena battle history" },
        ],
        correct: "b",
        explanation:
          "My Library is your saved working set; the Repository holds every record in the system.",
      },
    ],
    wrap: {
      takeaways: [
        "A library is a set of records, not a folder of files.",
        "One good record powers search, notes, recommendations, and citations.",
        "The research journey is a loop: ask, capture, check, organize, read, discover, cite.",
      ],
      checklist: [
        "I can explain what a record contains.",
        "I know where the Repository, My Library, and folders sit.",
        "I can name the seven moves of the loop.",
      ],
      successCheck:
        "You can explain why one good record is better than forty loose PDFs.",
      nextPractice:
        "In a conventional reference manager, open the full library and inspect one paper's details panel. The fields you see are the same fields this journey depends on.",
      researchNext:
        "Next: capture the sources for your current chapter without losing a single one.",
      boundary:
        "Sync, collaboration, and a word-processor plugin are outside this prototype. The course flags each boundary as it comes.",
    },
  },

  /* ============================================================
     2 — FOUNDATION
     ============================================================ */
  {
    id: "capture-sources",
    number: 2,
    title: "Capture: bring sources in",
    subtitle: "One drop zone for PDFs, identifiers, citation files, and Scholar links.",
    summary:
      "Use the right import route for each source and understand what the importer keeps.",
    duration: "10 min",
    level: "Foundation",

    objectives: [
      "Choose the right import route for a PDF, a DOI, a citation file, or a web link.",
      "Import one source through the Re:Search drop zone.",
      "Predict which metadata each route will and will not supply.",
    ],
    prerequisite:
      "Complete Course 1, or know what a reference record is.",    tags: ["Import", "PDF", "BibTeX", "Scholar"],
    loopStep: 1,
    concept: {
      lead:
        "The hardest part of a library is getting sources in without losing what makes them useful. Re:Search accepts the same four families a conventional manager does: a file, an identifier, a citation export, or a web link. The route matters because each one gives the importer a different amount of truth.",
      bullets: [
        {
          title: "PDF: the file is the starting point",
          body:
            "Metadata is extracted heuristically from the document, so the review form is part of the import, not an optional extra.",
        },
        {
          title: "Identifier: the cleanest metadata",
          body:
            "A DOI or arXiv id resolves through a registry. When you have an identifier, use it before importing the PDF.",
        },
        {
          title: "Citation file: many records at once",
          body:
            "BibTeX, RIS, EndNote, and other citation exports carry structured fields; a multi-entry file opens a review navigator.",
        },
        {
          title: "Scholar link: the web route",
          body:
            "A Google Scholar export link can be dropped like a file; the app fetches the citation export instead of a PDF.",
        },
      ],
      mapping: [
        {
          familiar: "Add entry manually",
          research: "Not built in; use an identifier or citation file",
          boundary: true,
        },
        { familiar: "Browser importer", research: "Drop a Scholar export link" },
        { familiar: "Import from file", research: "Drop a PDF, BibTeX, RIS, or EndNote file" },
        {
          familiar: "Watched folder",
          research: "Not built in; use the drop zone",
          boundary: true,
        },
      ],
      familiarHabit:
        "A browser importer fills a record from the page; a file import is the fallback. Re:Search puts both routes in the same drop zone.",
      researchMove:
        "Capture the source you have, not the source you wish you had. A DOI is better than a PDF you cannot identify.",
    },
    demo: {
      intro:
        "The Upload page is one surface with four routes. Watch how the review form changes with the route you choose.",
      livePath: "/upload",
      liveLabel: "Open the upload page",
      steps: [
        {
          shotId: "upload",
          title: "The drop zone",
          caption:
            "Drop a PDF, BibTeX, RIS, or EndNote file; paste a DOI or arXiv id; or use the BibTeX guide below.",
        },
        {
          shotId: "upload-identifier-review",
          title: "Identifier → review",
          caption:
            "A DOI or arXiv id resolves into a populated record. This is the cleanest starting point when the identifier exists.",
        },
        {
          shotId: "upload-pdf-review",
          title: "PDF → review",
          caption:
            "A PDF produces a heuristic record. The review form is where you correct what extraction guessed.",
        },
        {
          shotId: "upload-bibtex-popup",
          title: "Many records at once",
          caption:
            "A multi-entry BibTeX file opens the per-entry navigator, so each record gets its own review.",
        },
      ],
    },
    simulation: {
      kind: "classify",
      title: "Choose the route",
      scenario:
        "You have six sources in front of you. Match each one to the import route that will give the cleanest result.",
      prompt: "Send each source to the right route.",
      categories: [
        { id: "file", label: "Drop a file" },
        { id: "identifier", label: "Paste an identifier" },
        { id: "citation", label: "Import a citation file or link" },
      ],
      items: [
        { id: "pdf", text: "A PDF downloaded from IEEE Xplore", category: "file" },
        { id: "doi", text: "DOI 10.1145/3292500.3330701", category: "identifier" },
        { id: "arxiv", text: "arXiv:1706.03762", category: "identifier" },
        { id: "bib", text: "A .bib file exported from Google Scholar", category: "citation" },
        { id: "enw", text: "A Google Scholar EndNote export link", category: "citation" },
        { id: "ris", text: "A .ris file from Scopus", category: "citation" },
      ],
      explanation:
        "PDFs are read heuristically; identifiers fetch registry metadata; citation files carry structured fields for one or many records. Matching the route to the source is the first quality decision in the library.",
      hint: "A link that ends in a citation export is still a citation import, not a PDF.",
    },
    quiz: [
      {
        id: "q1",
        prompt: "Which route usually gives the cleanest metadata?",
        options: [
          { id: "a", text: "A PDF import" },
          { id: "b", text: "A DOI or arXiv identifier" },
          { id: "c", text: "A scanned page" },
          { id: "d", text: "A screenshot of the abstract" },
        ],
        correct: "b",
        explanation:
          "The identifier resolves through a registry, so the fields come structured rather than extracted from layout.",
      },
      {
        id: "q2",
        prompt: "A BibTeX file contains 12 entries. What does the import do?",
        options: [
          { id: "a", text: "Imports only the first entry" },
          { id: "b", text: "Steps through each entry in a review navigator" },
          { id: "c", text: "Rejects the whole file" },
          { id: "d", text: "Merges all 12 into one record" },
        ],
        correct: "b",
        explanation:
          "Multi-record files are split so each entry can be reviewed and saved on its own.",
      },
      {
        id: "q3",
        prompt: "Why review a PDF import before saving?",
        options: [
          { id: "a", text: "PDF extraction is heuristic" },
          { id: "b", text: "PDFs are always encrypted" },
          { id: "c", text: "The file is too large" },
          { id: "d", text: "The title is always missing" },
        ],
        correct: "a",
        explanation:
          "Layout extraction can grab running heads, wrong authors, or a truncated title; the review form is the correction step.",
      },
    ],
    wrap: {
      takeaways: [
        "Four routes: file, identifier, citation file, Scholar link.",
        "Identifiers are the cleanest metadata when they exist.",
        "Multi-record files are reviewed one entry at a time.",
      ],
      checklist: [
        "I can choose the right route for a PDF, a DOI, and a .bib file.",
        "I know that a PDF import needs review.",
        "I can explain what a Scholar export link does.",
      ],
      successCheck:
        "You can import one source by its DOI and explain where each field came from.",
      nextPractice:
        "Try a browser importer on one article page, then import the same article from its DOI. Compare the two records.",
      researchNext:
        "Next: make the record trustworthy before it influences search, notes, or the bibliography.",
      boundary:
        "There is no watched-folder import in this prototype; drop the file into the upload surface.",
    },
  },

  /* ============================================================
     3 — CORE
     ============================================================ */
  {
    id: "trust-the-record",
    number: 3,
    title: "Trust the record",
    subtitle: "Metadata, validation, and duplicates: the difference between a file and a source.",
    summary:
      "Check the fields search, citation, and deduplication depend on; stop duplicates before they split your work.",
    duration: "10 min",
    level: "Core",

    objectives: [
      "Verify the five fields a citation depends on.",
      "Recognize a duplicate before it splits the library.",
      "Correct an extraction error from the review form or the record editor.",
    ],
    prerequisite:
      "Complete Course 2, or have at least one imported paper.",    tags: ["Metadata", "Validation", "Duplicates"],
    loopStep: 2,
    concept: {
      lead:
        "A PDF is not a source; the record is. If the title is truncated, the author list says 'et al.', or the DOI is missing, the paper will not be found, cited correctly, or recognized as a duplicate. Record quality is not housekeeping; it is what makes every later step trustworthy.",
      bullets: [
        {
          title: "The fields that matter",
          body:
            "Title, authors, year, venue, DOI, abstract, and keywords. If a field appears in your reference list or drives search, it has to be right.",
        },
        {
          title: "Validation is a promise",
          body:
            "A valid record is ready to feed the recommendation index. Missing fields are notes to your future self, not a moral judgment.",
        },
        {
          title: "Duplicates split your work",
          body:
            "The importer checks exact DOI and near-identical titles. A second record means split notes, split citations, and a bibliography that cites the same paper twice.",
        },
      ],
      mapping: [
        { familiar: "Details panel", research: "Inspector → Details" },
        {
          familiar: "Check for duplicates",
          research: "Upload duplicate banner + Repository check",
        },
        { familiar: "Fix match", research: "Review form or paper viewer → Edit" },
      ],
      familiarHabit:
        "The details panel is the source of truth. Its search and its citation fields read that record, not the PDF file name.",
      researchMove:
        "Fix the record at the moment of import. The longer a bad record sits in the library, the more places it has to spread.",
    },
    demo: {
      intro:
        "Watch the import review, the duplicate warning, and the inspector show the same record from three angles.",
      livePath: "/repository",
      liveLabel: "Open the Repository",
      steps: [
        {
          shotId: "upload-identifier-review",
          title: "Review before save",
          caption:
            "The identifier import populates the fields, but the review form still asks you to confirm them. A duplicate banner appears when the DOI or title already exists.",
        },
        {
          shotId: "repository-list",
          title: "Validation in the table",
          caption:
            "The table carries the record's subject, category, authors, year, and type. The validity state is part of what the recommendation index sees.",
        },
        {
          shotId: "repository-inspector",
          title: "The live record",
          caption:
            "The inspector is the same record after it enters the library. Edit the fields here when a correction arrives later.",
        },
        {
          shotId: "upload-pdf-review",
          title: "Correcting extraction",
          caption:
            "A PDF review is the same discipline with more to fix: title, authors, venue, and DOI are the usual suspects.",
        },
      ],
    },
    simulation: {
      kind: "classify",
      title: "Keep or fix",
      scenario:
        "You are reviewing an import. The importer also flags that this DOI already exists in the library. Sort each field before you save.",
      prompt: "Mark each field as ready to keep or needing a fix.",
      categories: [
        { id: "keep", label: "Keep" },
        { id: "fix", label: "Fix before saving" },
      ],
      items: [
        { id: "title", text: "Title: ATTENTION IS ALL YOU NEED", category: "fix" },
        { id: "authors", text: "Authors: Vaswani et al.", category: "fix" },
        { id: "year", text: "Year: 2017", category: "keep" },
        { id: "doi", text: "DOI: 10.48550/arXiv.1706.03762", category: "keep" },
        { id: "venue", text: "Venue: —", category: "fix" },
        { id: "abstract", text: "Abstract: present", category: "keep" },
      ],
      explanation:
        "Fix what a citation needs; keep what is already correct. Then resolve the duplicate: open the existing record, compare the two, and merge or remove before saving a second copy. A duplicate is not a second opinion; it is the same source in two places.",
      hint: "The duplicate warning is about the record's identity, not about the file attached to it.",
    },
    quiz: [
      {
        id: "q1",
        prompt: "Which field is the strongest duplicate signal?",
        options: [
          { id: "a", text: "Title" },
          { id: "b", text: "DOI" },
          { id: "c", text: "Year" },
          { id: "d", text: "Abstract" },
        ],
        correct: "b",
        explanation:
          "An exact DOI is the clearest identity signal; near-identical titles are the fallback when a DOI is absent.",
      },
      {
        id: "q2",
        prompt: "Why fix metadata before the paper enters the library?",
        options: [
          { id: "a", text: "It makes the PDF smaller" },
          { id: "b", text: "Search and citations read the record" },
          { id: "c", text: "It renames the stored file" },
          { id: "d", text: "The browser requires it" },
        ],
        correct: "b",
        explanation:
          "The record feeds search, the recommendation vectors, the reference list, and duplicate checks. A bad field travels with all of them.",
      },
      {
        id: "q3",
        prompt: "You find an empty keyword field. What is the best response?",
        options: [
          { id: "a", text: "Ignore it; keywords are decorative" },
          {
            id: "b",
            text: "Add three to five meaningful keywords so the content signals have more to work with",
          },
          { id: "c", text: "Delete the paper" },
          { id: "d", text: "Change the title instead" },
        ],
        correct: "b",
        explanation:
          "Keywords are part of the prepared text and the metadata signal; a small, accurate set improves retrieval without inventing claims.",
      },
    ],
    wrap: {
      takeaways: [
        "The record, not the PDF, is the source of truth.",
        "Fix title, authors, year, venue, DOI, and keywords at import time.",
        "Resolve duplicates before saving; two records split notes and citations.",
      ],
      checklist: [
        "I can name the fields a citation depends on.",
        "I know what a duplicate warning is telling me.",
        "I can correct a record in the review form or the inspector.",
      ],
      successCheck:
        "You can spot a missing abstract or a duplicate before you save.",
      nextPractice:
        "Open a paper in a conventional manager and compare its details panel with the PDF's first page. Every mismatch is a future citation error.",
      researchNext:
        "Next: organize the trustworthy records into working folders so the next reading session starts in seconds.",
      boundary:
        "Validation here is about recommendation readiness and citation quality; it is not a claim that the paper's content is correct.",
    },
  },

  /* ============================================================
     4 — CORE
     ============================================================ */
  {
    id: "organize-the-library",
    number: 4,
    title: "Organize the library",
    subtitle: "Saved papers, folders, filters, and search: make the next session start in seconds.",
    summary:
      "Use My Library and folders as working views over one repository, not duplicate piles.",
    duration: "9 min",
    level: "Core",

    objectives: [
      "Distinguish the Repository from My Library.",
      "Create a folder and file one paper into more than one folder.",
      "Find a saved paper with search or filters without scrolling.",
    ],
    prerequisite:
      "Complete Course 3, or have at least one trustworthy record.",    tags: ["My Library", "Folders", "Filters", "Search"],
    loopStep: 3,
    concept: {
      lead:
        "A library that cannot answer 'where is that paper about X?' is still a Downloads folder. Organization is not sorting for its own sake; it is making the next literature-review session start in seconds instead of minutes.",
      bullets: [
        {
          title: "Repository vs My Library",
          body:
            "The Repository is everything cataloged. My Library is the working shortlist you saved for this thesis, chapter, or argument.",
        },
        {
          title: "Folders are views",
          body:
            "A folder labels the one record; it does not copy the PDF. The same paper can sit in a methods folder and a theory folder.",
        },
        {
          title: "Search and filters beat scrolling",
          body:
            "With PDF, recent, and unsorted filters plus title search, you should never open a 200-row table looking for one paper.",
        },
      ],
      mapping: [
        { familiar: "Full library", research: "Repository" },
        { familiar: "Collection", research: "Folder" },
        {
          familiar: "Tags",
          research: "Subject/category filters (no free-form tags)",
          boundary: true,
        },
        { familiar: "Search library", research: "Search box + filter console" },
      ],
      familiarHabit:
        "Collections do not copy the PDF; they label the one record. A paper can belong to several collections without becoming several papers.",
      researchMove:
        "Name folders after the work they support, not after the file type: Thesis core, Methods, Philippine context, Read later.",
    },
    demo: {
      intro:
        "The shortlist, its folders, and its search all operate on the same saved records. Watch how a view narrows without duplicating.",
      livePath: "/library",
      liveLabel: "Open My Library",
      steps: [
        {
          shotId: "library",
          title: "My Library",
          caption:
            "The saved-paper workspace: folders, an ask box, filters, a search box, and the shortlist itself.",
        },
        {
          shotId: "library-grid",
          title: "Grid view",
          caption:
            "The same records as cards. The view changes; the underlying record does not.",
        },
        {
          shotId: "library-search",
          title: "Search the collection",
          caption:
            "Typing narrows the saved papers. Search is a view over the library, not a new folder.",
        },
        {
          shotId: "library-filter-pdf",
          title: "Quick filters",
          caption:
            "With PDF, recent, and unsorted filters answer the three most common questions before you type anything.",
        },
      ],
    },
    simulation: {
      kind: "classify",
      title: "File the reading pile",
      scenario:
        "You are starting the related-literature chapter with four papers on the desk. Create a working order that will still make sense next week.",
      prompt: "Send each paper to the folder where you would look for it again.",
      categories: [
        { id: "core", label: "Core theory" },
        { id: "methods", label: "Methods" },
        { id: "context", label: "Philippine context" },
        { id: "later", label: "Read later" },
      ],
      items: [
        { id: "attention", text: "Attention Is All You Need", category: "core" },
        {
          id: "sbert",
          text: "Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks",
          category: "methods",
        },
        {
          id: "qa",
          text: "Quality Assurance in Philippine Higher Education",
          category: "context",
        },
        {
          id: "unread",
          text: "A survey you have downloaded but not read yet",
          category: "later",
        },
      ],
      explanation:
        "Folders should answer 'where would I look for this again?'. A paper can also live in more than one folder when it genuinely serves more than one argument; the record stays single.",
      hint: "Methods papers explain how; context papers explain where; the reading pile is for sources you have not assessed yet.",
    },
    quiz: [
      {
        id: "q1",
        prompt: "Where does a saved paper live?",
        options: [
          { id: "a", text: "As a copy in My Library" },
          { id: "b", text: "As one record, viewed in My Library" },
          { id: "c", text: "As a folder on the desktop" },
          { id: "d", text: "In the upload queue" },
        ],
        correct: "b",
        explanation:
          "Saving adds the record to a working view; it does not create a second paper.",
      },
      {
        id: "q2",
        prompt: "Which quick filter finds papers with a stored PDF?",
        options: [
          { id: "a", text: "Recent" },
          { id: "b", text: "With PDF" },
          { id: "c", text: "Unsorted" },
          { id: "d", text: "Author" },
        ],
        correct: "b",
        explanation:
          "The PDF filter is the fastest way to separate read-ready records from citation-only ones.",
      },
      {
        id: "q3",
        prompt: "You half-remember a title. What is the fastest route?",
        options: [
          { id: "a", text: "Scroll the whole library" },
          { id: "b", text: "Sort by year and guess" },
          { id: "c", text: "Search the collection" },
          { id: "d", text: "Open every row" },
        ],
        correct: "c",
        explanation:
          "Search is a direct view over the saved records; scrolling is what search is for.",
      },
    ],
    wrap: {
      takeaways: [
        "My Library is a working shortlist; the Repository is the full library.",
        "Folders are views over one record, not copies.",
        "Search and quick filters are faster than scrolling.",
      ],
      checklist: [
        "I can save a paper and find it again.",
        "I can explain the difference between the Repository and My Library.",
        "I can name the three quick filters.",
      ],
      successCheck:
        "You can find a saved paper in two actions without scanning the whole list.",
      nextPractice:
        "In a conventional reference manager, create two collections for your current chapter: one for the argument, one for the reading pile. Add one paper to both and confirm it is still one record.",
      researchNext:
        "Next: read with a place to put what you learn, and follow the citation trail from one good source.",
    },
  },

  /* ============================================================
     5 — CORE
     ============================================================ */
  {
    id: "read-and-connect",
    number: 5,
    title: "Read and connect",
    subtitle: "Notes, PDFs, and the similar-papers graph.",
    summary:
      "Read with a place to put what you learn, and follow the citation trail from one good source.",
    duration: "10 min",
    level: "Core",

    objectives: [
      "Capture a note that includes the page number and the place you will use it.",
      "Move between a paper's record, PDF, notes, and similar papers.",
      "Use one trusted paper as a seed for related work.",
    ],
    prerequisite:
      "Complete Course 4, or have at least one organized paper.",    tags: ["Notes", "PDF", "Similar papers", "Reading"],
    loopStep: 4,
    concept: {
      lead:
        "Reading for a thesis is not just opening PDFs. It is capturing the one sentence you will cite, in the record you will cite it from, with enough context to remember why it mattered.",
      bullets: [
        {
          title: "Write for your future self",
          body:
            "A useful note has a claim, a locator, and a reason: 'p. 4 — content-based filtering profiles items from their text — use in the Ch. 2 definition.'",
        },
        {
          title: "Keep the file one click away",
          body:
            "The PDF tab attaches the stored file to the record, so the source and the evidence never drift apart.",
        },
        {
          title: "Follow the neighborhood",
          body:
            "Similar papers, the graph, and citation links turn one good source into a set of candidates for the next reading session.",
        },
      ],
      mapping: [
        {
          familiar: "Reader highlights and sticky notes",
          research: "Notes tab (write the page number)",
        },
        { familiar: "Open PDF", research: "PDF tab" },
        { familiar: "Related research", research: "Similar tab + graph" },
        {
          familiar: "Annotations sync",
          research: "Not in this prototype; notes stay local",
          boundary: true,
        },
      ],
      familiarHabit:
        "A conventional reader keeps highlights and notes next to the paper. In this prototype the Notes tab is the annotation surface; put the page number in the note yourself.",
      researchMove:
        "A note without a page number is a future citation you cannot verify. Write the locator while the page is still open.",
    },
    demo: {
      intro:
        "The inspector has four tabs. Notes, PDF, and Similar are the reading desk; Details is the record you already checked.",
      livePath: "/repository",
      liveLabel: "Open the Repository",
      steps: [
        {
          shotId: "repository-inspector-notes",
          title: "Notes",
          caption:
            "A private note field saved as you type. Put the claim, the page, and the chapter where you expect to use it.",
        },
        {
          shotId: "repository-inspector-pdf",
          title: "PDF",
          caption:
            "The stored file sits one click from the record. Open it in the viewer or full size when you need to check a passage.",
        },
        {
          shotId: "repository-inspector-similar",
          title: "Similar",
          caption:
            "The graph starts from this paper and shows its nearest neighbors in the repository. Edge strength is a hint, not a citation.",
        },
        {
          shotId: "library-graph-selected",
          title: "The collection graph",
          caption:
            "The same idea at collection scale: group similar saved papers into a neighborhood you can read in order.",
        },
      ],
    },
    simulation: {
      kind: "multi",
      title: "Notes worth keeping",
      scenario:
        "You have finished reading a paper and the Notes tab is open. Four candidate notes are in front of you.",
      prompt: "Select the two notes that will still be useful when you draft the chapter.",
      options: [
        {
          id: "good1",
          text: "p. 4 — 'Content-based filtering profiles items from their text' — use in the Ch. 2 definition.",
        },
        { id: "bad1", text: "This paper is good." },
        {
          id: "good2",
          text: "p. 7 — 'Hybrid fusion offsets single-signal failure' — compare with Burke (2002) in the hybrid section.",
        },
        { id: "bad2", text: "Full-page screenshot; no page number, no comment." },
      ],
      correct: ["good1", "good2"],
      explanation:
        "A useful note records the claim, the page, and the reason to return. 'This paper is good' records none of them, and a screenshot without a locator is a second reading.",
      hint: "Ask: could I cite this note in six weeks without reopening the paper?",
    },
    quiz: [
      {
        id: "q1",
        prompt: "Where do private reading notes live on a paper?",
        options: [
          { id: "a", text: "The Notes tab" },
          { id: "b", text: "The abstract" },
          { id: "c", text: "The PDF file name" },
          { id: "d", text: "The citation export" },
        ],
        correct: "a",
        explanation:
          "Notes hang off the record, so they come back when the paper does.",
      },
      {
        id: "q2",
        prompt: "What does the Similar tab show?",
        options: [
          { id: "a", text: "A metadata editor" },
          { id: "b", text: "Papers connected to this one" },
          { id: "c", text: "A duplicate remover" },
          { id: "d", text: "A citation style picker" },
        ],
        correct: "b",
        explanation:
          "Similar visualizes the paper's neighborhood in the repository; the edge strength is evidence, not proof of relevance.",
      },
      {
        id: "q3",
        prompt: "Which note will help you most later?",
        options: [
          { id: "a", text: "'Good paper.'" },
          { id: "b", text: "A claim, a page number, and why it matters" },
          { id: "c", text: "The whole PDF" },
          { id: "d", text: "The title repeated" },
        ],
        correct: "b",
        explanation:
          "The claim/page/reason structure is what turns reading into a citable argument.",
      },
    ],
    wrap: {
      takeaways: [
        "A note is a promise to your future chapter: claim, page, reason.",
        "Notes and PDF stay attached to the record.",
        "Similar papers turn one source into a reading neighborhood.",
      ],
      checklist: [
        "I can leave a page-anchored note.",
        "I can open the stored PDF from the record.",
        "I can explain what the Similar graph is showing.",
      ],
      successCheck:
        "You can write one note that a future reader could act on without asking you.",
      nextPractice:
        "In a conventional reader, highlight one sentence and add a sticky note with the page number and the chapter where you will use it. Then find the same paper through Related Research.",
      researchNext:
        "Next: use what you already have to ask for the next paper, and read why the system ranked it.",
      boundary:
        "This prototype does not annotate the PDF directly. The Notes tab is the local annotation surface; write the page number into the note.",
    },
  },

  /* ============================================================
     6 — CORE
     ============================================================ */
  {
    id: "discover-next-paper",
    number: 6,
    title: "Discover the next paper",
    subtitle: "Query, seed, pipelines, and the score breakdown.",
    summary:
      "Ask for the next paper in the way that fits what you already have, and read why it ranked.",
    duration: "12 min",
    level: "Core",

    objectives: [
      "Choose between a query search and a seed-paper search.",
      "Read the evidence behind a ranked result, including its score components.",
      "Save a discovered paper into the folder where it belongs.",
    ],
    prerequisite:
      "Complete Course 5, or be comfortable searching the Repository.",    tags: ["Recommendations", "Seed search", "Pipelines", "MMR"],
    loopStep: 5,
    concept: {
      lead:
        "Search is not one algorithm. Re:Search blends lexical, semantic, and metadata signals; the pipeline you choose decides which signal leads. The first skill is choosing the input. The second is reading why a paper ranked.",
      bullets: [
        {
          title: "Two ways in: query or seed",
          body:
            "Use a query when you can name the topic; use a seed when you have one good paper but not the words that describe its neighborhood.",
        },
        {
          title: "The pipeline decides which signal leads",
          body:
            "TF-IDF is lexical, S-BERT is semantic, metadata uses title/abstract/keywords/year, and the hybrids blend them.",
        },
        {
          title: "Top-K and MMR shape the list",
          body:
            "Top-K sets the depth. Diversify (MMR) trades a little relevance for less redundancy when the first list repeats the same idea.",
        },
        {
          title: "A score is a hint, not a verdict",
          body:
            "Read the title and abstract against your question. A high score means the active signals agree, not that the paper is relevant.",
        },
      ],
      mapping: [
        { familiar: "a recommendation feed", research: "Recommend scope" },
        { familiar: "Related research", research: "Seed mode + Similar" },
        { familiar: "Search by keyword", research: "Query mode + pipeline" },
        { familiar: "Save to library", research: "Star or save to My Library" },
      ],
      familiarHabit:
        "A recommendation feed learns from your library; Re:Search shows the signals and lets you choose the pipeline, so you can see why a paper appeared.",
      researchMove:
        "Start with one paper you trust, then ask for its neighborhood. Switch to query mode when you can name the topic without pointing at a paper.",
    },
    demo: {
      intro:
        "The Recommend scope, the algorithm bar, and the score bar are the three controls that make a search explainable.",
      livePath: "/repository",
      liveLabel: "Open the Recommend scope",
      steps: [
        {
          shotId: "repository-recommend",
          title: "A ranked query",
          caption:
            "The same table, ranked by the active pipeline. Each row carries a score bar and a signal breakdown.",
        },
        {
          shotId: "repository-algorithm-dials",
          title: "The algorithm bar",
          caption:
            "Six presets plus a custom blend. The active pipeline decides which signal leads and how the scores combine.",
        },
        {
          shotId: "repository-recommend-ghost-wire",
          title: "Same query, another pipeline",
          caption:
            "Changing the pipeline re-ranks the same candidates. The order and the scores move; the question does not.",
        },
        {
          shotId: "repository-web",
          title: "The live web",
          caption:
            "The Web scope ranks OpenAlex, Crossref, and arXiv hits with the same pipeline. Import the ones that survive your reading.",
        },
        {
          shotId: "repository-stats-for-nerds",
          title: "Stats for Nerds",
          caption:
            "The trace shows the prepared query, candidates, per-signal scores, normalization, and final order. This is where a surprising rank becomes explainable.",
        },
      ],
    },
    simulation: {
      kind: "multi",
      title: "Read the results",
      scenario:
        "Your query is 'hybrid recommendation for academic papers'. The system returns four results; you have time to open two.",
      prompt: "Select the two results you would open first.",
      options: [
        {
          id: "right1",
          text: "A Hybrid Content-Based Recommender for Scientific Literature",
          detail: "Combines lexical and semantic similarity to rank papers for a literature review.",
        },
        {
          id: "wrong1",
          text: "Deep Learning for Medical Image Segmentation",
          detail: "A U-Net architecture for radiology images.",
        },
        {
          id: "right2",
          text: "Combining TF-IDF and Sentence Embeddings for Paper Recommendation",
          detail: "A hybrid ranking model evaluated on academic paper retrieval.",
        },
        {
          id: "wrong2",
          text: "A Survey of Collaborative Filtering",
          detail: "User-item matrix factorization for product recommendations.",
        },
      ],
      correct: ["right1", "right2"],
      explanation:
        "Read the title and snippet against your question. The high-scoring off-topic hits are the reason a score is a hint: the active signals found words, not relevance.",
      hint: "A hybrid paper-recommendation result should mention both a hybrid/combination and academic papers.",
    },
    quiz: [
      {
        id: "q1",
        prompt: "When is seed mode the better input?",
        options: [
          { id: "a", text: "You have a good paper but not the keywords" },
          { id: "b", text: "You have no papers at all" },
          { id: "c", text: "You want to generate citations" },
          { id: "d", text: "You want to export the library" },
        ],
        correct: "a",
        explanation:
          "A seed tells the system what 'more like this' means when you cannot name the topic.",
      },
      {
        id: "q2",
        prompt: "What does Diversify (MMR) do?",
        options: [
          { id: "a", text: "Makes the list more diverse" },
          { id: "b", text: "Makes the list longer" },
          { id: "c", text: "Changes the citation style" },
          { id: "d", text: "Deletes duplicates" },
        ],
        correct: "a",
        explanation:
          "MMR penalizes papers that are too similar to ones already selected, trading some relevance for coverage.",
      },
      {
        id: "q3",
        prompt: "Which pipeline is purely lexical?",
        options: [
          { id: "a", text: "TF-IDF" },
          { id: "b", text: "S-BERT" },
          { id: "c", text: "Metadata" },
          { id: "d", text: "The three-signal hybrid" },
        ],
        correct: "a",
        explanation:
          "TF-IDF matches terms. S-BERT adds meaning; metadata adds structured fields; the hybrids combine signals.",
      },
      {
        id: "q4",
        prompt: "What does the score bar show?",
        options: [
          { id: "a", text: "The blend of the active pipeline's signals" },
          { id: "b", text: "The paper's citation count" },
          { id: "c", text: "The publication year" },
          { id: "d", text: "The file size" },
        ],
        correct: "a",
        explanation:
          "The bar is the pipeline's combined score, with the component signals available in the row and the Stats for Nerds trace.",
      },
    ],
    wrap: {
      takeaways: [
        "Query when you can name it; seed when you can point at it.",
        "The pipeline decides which signal leads; the score bar shows the blend.",
        "Rank is evidence, not relevance. Read the paper before you trust the order.",
      ],
      checklist: [
        "I can choose query or seed for a task.",
        "I can explain what TF-IDF, S-BERT, and metadata contribute.",
        "I can use Top-K and Diversify deliberately.",
        "I can open Stats for Nerds when a rank surprises me.",
      ],
      successCheck:
        "You can explain why a recommendation appeared using at least one signal.",
      nextPractice:
        "In a conventional manager, open related research from a paper you trust and compare its suggestions with a keyword search for the same topic.",
      researchNext:
        "Next: when one run is not enough, compare the six pipelines in the Arena and read the agreement structure.",
    },
  },

  /* ============================================================
     7 — ADVANCED
     ============================================================ */
  {
    id: "compare-in-arena",
    number: 7,
    title: "Compare in the Arena",
    subtitle: "Six pipelines, one query, and what agreement can and cannot tell you.",
    summary:
      "Run a battle, read the winner and the pairwise table, and explain that agreement is not correctness.",
    duration: "10 min",
    level: "Advanced",

    objectives: [
      "Explain what the Arena compares and what a consensus winner means.",
      "Run a battle and read the agreement and too-close verdicts.",
      "Record the query, depth, and pipeline names for a reproducible run.",
    ],
    prerequisite:
      "Complete Course 6, or have a query or seed paper to compare.",    tags: ["Arena", "Consensus", "Agreement", "Evaluation"],
    loopStep: 5,
    concept: {
      lead:
        "The Arena runs all six pipelines on the same query or seed. It does not ask which list is 'right'; it asks where the pipelines agree. That agreement is evidence about robustness, not relevance.",
      bullets: [
        {
          title: "Same input, six pipelines",
          body:
            "One query or seed, one depth (Top 5, 10, or 15), and six ranked lists. The comparison is controlled because the input does not change.",
        },
        {
          title: "Consensus and pairwise",
          body:
            "Consensus counts how many pipelines ranked a paper, then averages its rank. Pairwise reports overlap@K and the mean rank gap for every pair.",
        },
        {
          title: "The winner is agreement breadth",
          body:
            "Each paper's votes are weighted by pipeline independence. A disjoint pipeline counts more; a hybrid cannot win by its own components re-confirming it.",
        },
        {
          title: "Write what the run shows",
          body:
            "One run is evidence about that query, not proof that a pipeline is the best recommender for every user.",
        },
      ],
      mapping: [
        {
          familiar: "No direct equivalent",
          research: "Arena",
          boundary: true,
        },
        { familiar: "Related research", research: "Similar graph" },
        { familiar: "Comparing search results", research: "Battle grid + pairwise table" },
        { familiar: "Reporting a method", research: "Interpretation paragraph" },
      ],
      familiarHabit:
        "Conventional managers do not expose pipeline comparison; this is Re:Search's research instrument, built for the thesis's comparative question.",
      researchMove:
        "Use the Arena when you need to compare configurations, and report the winner share with the caveat that it measures agreement, not human relevance.",
    },
    demo: {
      intro:
        "A battle moves from the cabinet to the winner, then to the evidence that explains it.",
      livePath: "/evaluation",
      liveLabel: "Open the Arena",
      steps: [
        {
          shotId: "arena-query-typed",
          title: "Set the battle",
          caption:
            "A query or seed, a depth, and a scope. Every pipeline will receive exactly the same input.",
        },
        {
          shotId: "arena-battling",
          title: "All six run",
          caption:
            "The meter tracks the six pipelines as they finish. The battle is a controlled comparison, not a popularity poll.",
        },
        {
          shotId: "arena-winner",
          title: "The winner",
          caption:
            "The winner is the pipeline with the largest share of independence-weighted consensus in this run.",
        },
        {
          shotId: "arena-pairwise",
          title: "Pairwise agreement",
          caption:
            "Overlap@K and the mean rank gap show which pipelines behave alike and which diverge.",
        },
        {
          shotId: "arena-interpretation",
          title: "The write-up",
          caption:
            "The interpretation paragraph turns the run into citation-ready prose in APA 7 and MLA 9.",
        },
      ],
    },
    simulation: {
      kind: "choice",
      title: "Interpret the battle",
      scenario:
        "In one Arena run, the three-signal hybrid wins with a 0.72 share. The lexical pipeline has a 0.41 share. The pairwise overlap between the two is high.",
      prompt: "What is the safest conclusion?",
      options: [
        {
          id: "best",
          text: "The hybrid is the best recommender for every query.",
        },
        {
          id: "agreement",
          text: "In this run, the hybrid captured the widest independence-weighted consensus among these pipelines.",
        },
        {
          id: "broken",
          text: "The lexical pipeline is broken.",
        },
        {
          id: "short",
          text: "The query was too short.",
        },
      ],
      correct: "agreement",
      explanation:
        "The Arena measures agreement among pipelines, not relevance against human judgments. The safe claim is about this run's consensus structure; 'best recommender' needs human evaluation and more than one query.",
      hint: "The winner share is a share of agreement, not a score against the user's needs.",
    },
    quiz: [
      {
        id: "q1",
        prompt: "What does the winner share measure?",
        options: [
          { id: "a", text: "Human relevance" },
          { id: "b", text: "Independence-weighted consensus" },
          { id: "c", text: "Citation count" },
          { id: "d", text: "Query length" },
        ],
        correct: "b",
        explanation:
          "The winner captures a share of the weighted consensus; the weighting discounts pipelines that share components.",
      },
      {
        id: "q2",
        prompt: "Two pipelines have high overlap@K. What does that mean?",
        options: [
          { id: "a", text: "They ranked many of the same papers" },
          { id: "b", text: "They are both wrong" },
          { id: "c", text: "One is a duplicate of the other" },
          { id: "d", text: "The query was bad" },
        ],
        correct: "a",
        explanation:
          "Overlap is a selection measure: how many papers both lists contain in the top K.",
      },
      {
        id: "q3",
        prompt: "Can the Arena tell you which pipeline best serves users?",
        options: [
          { id: "a", text: "Yes, always" },
          { id: "b", text: "Only with MMR" },
          { id: "c", text: "No; it measures agreement, and human evaluation is separate" },
          { id: "d", text: "Yes, if the winner share is high" },
        ],
        correct: "c",
        explanation:
          "Agreement is not relevance. The study's human evaluation covers acceptability and quality, not ranking relevance.",
      },
    ],
    wrap: {
      takeaways: [
        "The Arena compares six pipelines on the same input.",
        "Consensus and pairwise measures describe agreement, not correctness.",
        "Report the run's scope: one query or seed, one depth, one corpus.",
      ],
      checklist: [
        "I can run a battle and find the winner share.",
        "I can read overlap@K and the mean rank gap.",
        "I can explain why the winner is not automatically the best recommender.",
      ],
      successCheck:
        "You can state whether a run was decisive and why, without overclaiming.",
      nextPractice:
        "There is no direct equivalent. If you write about the comparison, cite the run's query, depth, pipeline names, and the agreement caveat.",
      researchNext:
        "Next: turn the evidence into a citation, in the style your thesis requires.",
      boundary:
        "The Arena is an in-system agreement instrument; it does not collect human relevance judgments.",
    },
  },

  /* ============================================================
     8 — CORE
     ============================================================ */
  {
    id: "cite-and-export",
    number: 8,
    title: "Cite and export",
    subtitle: "From a record to a reference list, in the style your thesis requires.",
    summary:
      "Set the style, copy the right form, and export the record for another tool.",
    duration: "8 min",
    level: "Core",

    objectives: [
      "Copy a formatted citation in the style the thesis requires.",
      "Export a record as BibTeX or RIS for another tool.",
      "Check a citation against the record before pasting it into the thesis.",
    ],
    prerequisite:
      "Complete Course 3, or have one verified record.",    tags: ["Citation style", "BibTeX", "Export", "Writing"],
    loopStep: 6,
    concept: {
      lead:
        "A citation is a promise that the reader can find the source. The style is the format of that promise; the record is the truth behind it. A citation plugin inserts that promise into a word processor. Re:Search copies or exports it, and your thesis template takes it from there.",
      bullets: [
        {
          title: "Set the style once",
          body:
            "Settings → Preferred citation style decides what Copy as → Formatted citation produces. APA, MLA, Chicago, and IEEE are available.",
        },
        {
          title: "Three copy forms",
          body:
            "Formatted citation for prose, BibTeX for a LaTeX editor, and a LaTeX \\cite command for a .bib workflow.",
        },
        {
          title: "Export the record",
          body:
            "The paper viewer's Export menu writes BibTeX, RIS, EndNote, or reference-manager files for another manager.",
        },
        {
          title: "Know the word-processor boundary",
          body:
            "Re:Search has no word-processor add-in. Copy the formatted citation or export the record, then paste it into the document.",
        },
      ],
      mapping: [
        {
          familiar: "citation plugin in a word processor",
          research: "Copy as → Formatted citation",
        },
        {
          familiar: "Export a record",
          research: "Paper viewer → Export (BibTeX/RIS/EndNote)",
        },
        { familiar: "Citation style", research: "Settings → Preferred citation style" },
        { familiar: "Bibliography", research: "Reference list from the copied citations" },
      ],
      familiarHabit:
        "A citation plugin inserts a live field in a word processor; Re:Search copies the formatted citation or exports the record, then you paste it into the thesis template.",
      researchMove:
        "Check the DOI and the author list before you paste. A citation is only as trustworthy as the record behind it.",
    },
    demo: {
      intro:
        "The citation path runs from Settings to the record menu to the paper viewer's export menu.",
      livePath: "/settings",
      liveLabel: "Open citation settings",
      steps: [
        {
          shotId: "settings",
          title: "Choose the style",
          caption:
            "Settings → Preferred citation style sets the default for Copy as → Formatted citation. Change it before you start pasting.",
        },
        {
          shotId: "repository-context-menu",
          title: "Copy as",
          caption:
            "Right-click a row for Copy as → Formatted citation, BibTeX, or LaTeX \\cite. The menu is the fastest path during writing.",
        },
        {
          shotId: "repository-inspector-pdf",
          title: "Open the record",
          caption:
            "The paper viewer exposes the full record and its Export menu, where BibTeX, RIS, EndNote, and reference-manager files are written.",
        },
      ],
    },
    simulation: {
      kind: "classify",
      title: "Choose the output",
      scenario:
        "You are moving between your thesis template, a LaTeX editor, and a reference manager. Match each task to the right citation action.",
      prompt: "Send each task to the action that produces the right output.",
      categories: [
        { id: "formatted", label: "Copy as → Formatted citation" },
        { id: "bibtex", label: "Copy as → BibTeX" },
        { id: "latex", label: "Copy as → LaTeX \\cite" },
        { id: "export", label: "Paper viewer → Export" },
      ],
      items: [
        {
          id: "apa",
          text: "You need an APA 7 entry in the reference list.",
          category: "formatted",
        },
        {
          id: "latex",
          text: "You are writing in a LaTeX editor and need the entry in your .bib file.",
          category: "bibtex",
        },
        {
          id: "command",
          text: "You need an in-text \\cite{...} command in LaTeX.",
          category: "latex",
        },
        {
          id: "manager",
          text: "You are moving the paper into another reference manager.",
          category: "export",
        },
      ],
      explanation:
        "Formatted citation is for prose; BibTeX is the record's .bib entry; LaTeX \\cite is the in-text command; Export writes a file for another manager. Pick by the destination, not by habit.",
      hint: "The destination tells you the format: word processor → formatted, LaTeX editor → BibTeX, another manager → export.",
    },
    quiz: [
      {
        id: "q1",
        prompt: "Where do you set the default citation style?",
        options: [
          { id: "a", text: "Settings" },
          { id: "b", text: "Upload" },
          { id: "c", text: "The Arena" },
          { id: "d", text: "The PDF viewer" },
        ],
        correct: "a",
        explanation:
          "Settings → Preferred citation style controls Copy as → Formatted citation.",
      },
      {
        id: "q2",
        prompt: "Which output is best for a LaTeX editor?",
        options: [
          { id: "a", text: "A formatted citation" },
          { id: "b", text: "BibTeX" },
          { id: "c", text: "A DOI" },
          { id: "d", text: "The abstract" },
        ],
        correct: "b",
        explanation:
          "A LaTeX editor reads .bib entries; BibTeX preserves the structured record.",
      },
      {
        id: "q3",
        prompt: "What is the word-processor-plugin boundary in this prototype?",
        options: [
          {
            id: "a",
            text: "Re:Search has no word-processor add-in; copy or export the citation",
          },
          { id: "b", text: "Re:Search installs a plugin automatically" },
          { id: "c", text: "The reference manager cannot export" },
          { id: "d", text: "A word processor cannot use citations" },
        ],
        correct: "a",
        explanation:
          "The closest local move is Copy as → Formatted citation or Export, then paste into the document.",
      },
    ],
    wrap: {
      takeaways: [
        "Set the citation style before you start pasting.",
        "Formatted, BibTeX, LaTeX \\cite, and Export serve different destinations.",
        "The record's DOI and authors are the citation's foundation.",
      ],
      checklist: [
        "I can set the preferred citation style.",
        "I can copy a formatted citation from a row.",
        "I can export a BibTeX or RIS record.",
        "I can explain the word-processor-plugin boundary.",
      ],
      successCheck:
        "You can paste a citation that matches the record exactly.",
      nextPractice:
        "In a conventional manager, compare a formatted citation produced there with the same paper's Re:Search output. Check the DOI and author order.",
      researchNext:
        "Next: put the whole journey together in the capstone, from question to cited paragraph.",
      boundary:
        "This prototype copies or exports citations; it does not insert live citation fields into a word processor.",
    },
  },

  /* ============================================================
     9 — CAPSTONE
     ============================================================ */
  {
    id: "end-to-end-workflow",
    number: 9,
    title: "The end-to-end workflow",
    subtitle: "From a research question to a cited paragraph, in one pass.",
    summary:
      "Run the whole loop on a small sandbox: capture, check, organize, read, discover, compare, cite.",
    duration: "15 min",
    level: "Capstone",

    objectives: [
      "Run the full loop from question to citation on one new source.",
      "Make and justify one organization decision for that source.",
      "Produce a citation-ready record and a short next-reading list.",
    ],
    prerequisite:
      "Complete Courses 1–8, or bring one real thesis chapter.",    tags: ["Capstone", "Workflow", "Research journey"],
    loopStep: null,
    concept: {
      lead:
        "A research journey is a loop, not a straight line. You will run it once per chapter, once per argument, and once more when the thesis changes shape. The moves stay the same; the scale changes.",
      bullets: [
        {
          title: "Start with the question and the seed",
          body:
            "Write the concepts down, then find one paper you trust. The seed is the anchor for the first recommendation run.",
        },
        {
          title: "Capture and check before you write",
          body:
            "Import the candidates, review the records, and resolve duplicates. A bad record at the start becomes a bad citation at the end.",
        },
        {
          title: "Organize and read with a purpose",
          body:
            "Split the thesis core from the reading pile. Leave page-anchored notes and follow the similar-papers graph.",
        },
        {
          title: "Discover, compare, keep evidence",
          body:
            "Run recommendation searches, compare the pipelines in the Arena, and save the interpretation with its caveat.",
        },
        {
          title: "Cite from the record",
          body:
            "Set the style, copy the right form, export the record, and keep the bibliography reproducible.",
        },
      ],
      mapping: [
        { familiar: "Conventional loop", research: "Re:Search journey" },
        {
          familiar: "Import → Check → Organize → Read → Cite",
          research: "Upload → Inspector → My Library → Notes/Similar → Copy as/Export",
        },
        { familiar: "Search / related research", research: "Recommend + Arena" },
        {
          familiar: "Sync and collaboration",
          research: "Not in this prototype",
          boundary: true,
        },
      ],
      familiarHabit:
        "The same loop in a conventional manager: import, check details, file into collections, read and annotate, cite. Re:Search adds recommendation search and pipeline comparison.",
      researchMove:
        "When the loop breaks, go back one step: a bad citation usually starts with a bad record, and a bad recommendation starts with a vague question or a bad seed.",
    },
    demo: {
      intro:
        "Seven screens, one loop. Watch how each screen hands the same records to the next step.",
      livePath: "/home",
      liveLabel: "Start the live journey",
      steps: [
        {
          shotId: "home-researcher",
          title: "1. Ask",
          caption:
            "Start from the question. The home search sends it into the Recommend scope; the thesis topic is the anchor.",
        },
        {
          shotId: "upload-identifier-review",
          title: "2. Capture and check",
          caption:
            "Import the candidates, then review the metadata. The duplicate banner is the first quality gate.",
        },
        {
          shotId: "library",
          title: "3. Organize",
          caption:
            "Save the core papers and file them into working folders. The shortlist is the chapter's evidence desk.",
        },
        {
          shotId: "repository-inspector-notes",
          title: "4. Read and note",
          caption:
            "Leave a claim, a page, and a reason. The note travels with the record into the writing phase.",
        },
        {
          shotId: "repository-recommend",
          title: "5. Discover",
          caption:
            "Use query or seed mode to find the next paper. Read the score bar and the abstract, not just the rank.",
        },
        {
          shotId: "arena-winner",
          title: "6. Compare",
          caption:
            "When a run matters, compare the six pipelines and keep the winner share with its agreement caveat.",
        },
        {
          shotId: "repository-context-menu",
          title: "7. Cite and export",
          caption:
            "Copy the formatted citation or export the record. The citation is the loop closing on the paragraph.",
        },
      ],
    },
    simulation: {
      kind: "sequence",
      title: "Rebuild the loop",
      scenario:
        "The seven moves of the journey are on the desk in the wrong order. Rebuild the path a careful researcher would follow from a blank page to a cited paragraph.",
      prompt:
        "Click a step to add it to the path; click a chosen step to remove it. Check the order when all seven are placed.",
      steps: [
        {
          id: "cite",
          text: "Copy the citation in the required style and export the record.",
        },
        {
          id: "ask",
          text: "Frame the question and choose one seed paper you trust.",
        },
        {
          id: "read",
          text: "Read with page-anchored notes and follow the similar-papers graph.",
        },
        {
          id: "capture",
          text: "Import candidates from PDFs, identifiers, citation files, or Scholar links.",
        },
        {
          id: "check",
          text: "Review metadata, resolve duplicates, and keep only trustworthy records.",
        },
        {
          id: "organize",
          text: "Save the core papers and file them into thesis folders.",
        },
        {
          id: "discover",
          text: "Run recommendation searches and compare the pipelines in the Arena.",
        },
      ],
      correctOrder: [
        "ask",
        "capture",
        "check",
        "organize",
        "read",
        "discover",
        "cite",
      ],
      explanation:
        "Ask → capture → check → organize → read → discover/compare → cite. The loop is a cycle: a thin citation sends you back to the record, and a thin record sends you back to capture. The order is stable; the repetition is the work.",
      hint: "Nothing can be checked before it is captured, and nothing can be cited before it is read.",
    },
    quiz: [
      {
        id: "q1",
        prompt: "What is the cleanest import for a paper with a DOI?",
        options: [
          { id: "a", text: "Paste the DOI or arXiv id" },
          { id: "b", text: "Screenshot the abstract" },
          { id: "c", text: "Retype the title" },
          { id: "d", text: "Download the PDF and skip the record" },
        ],
        correct: "a",
        explanation:
          "The identifier route fetches structured metadata from a registry.",
      },
      {
        id: "q2",
        prompt: "The importer finds a duplicate DOI. What should you do?",
        options: [
          { id: "a", text: "Save both; duplicates are harmless" },
          {
            id: "b",
            text: "Open the existing record, compare, and merge or remove before saving a second copy",
          },
          { id: "c", text: "Change the DOI" },
          { id: "d", text: "Delete the whole library" },
        ],
        correct: "b",
        explanation:
          "Two records split notes and citations; resolve the identity before the new record enters.",
      },
      {
        id: "q3",
        prompt: "Where do page-anchored reading notes go?",
        options: [
          { id: "a", text: "The Notes tab" },
          { id: "b", text: "The abstract" },
          { id: "c", text: "The PDF file name" },
          { id: "d", text: "The Arena history" },
        ],
        correct: "a",
        explanation:
          "Notes stay attached to the record; write the page number into the note.",
      },
      {
        id: "q4",
        prompt: "What does an Arena winner mean?",
        options: [
          { id: "a", text: "It is the best recommender for all users" },
          {
            id: "b",
            text: "It captured the widest independence-weighted consensus in that run",
          },
          { id: "c", text: "It has the most citations" },
          { id: "d", text: "It is the fastest pipeline" },
        ],
        correct: "b",
        explanation:
          "The winner is a measure of agreement breadth, not relevance correctness.",
      },
      {
        id: "q5",
        prompt: "You are writing in a LaTeX editor. Which output do you need?",
        options: [
          { id: "a", text: "A formatted APA citation" },
          { id: "b", text: "BibTeX" },
          { id: "c", text: "A DOI" },
          { id: "d", text: "A screenshot of the paper" },
        ],
        correct: "b",
        explanation:
          "A LaTeX editor reads .bib entries; BibTeX carries the structured record.",
      },
    ],
    wrap: {
      takeaways: [
        "The loop is stable: ask, capture, check, organize, read, discover, cite.",
        "Quality at the record level compounds through every later step.",
        "A citation is the loop closing; a bad citation sends you back to the record.",
      ],
      checklist: [
        "I can run the full loop on a small set of papers.",
        "I know where to go back when a step fails.",
        "I can name the familiar equivalent of each Re:Search step.",
        "I can export a reproducible bibliography.",
      ],
      successCheck:
        "You can take one new source from import to citation without a checklist.",
      nextPractice:
        "Run the same seven moves in a conventional manager on one chapter: import, check Details, organize collections, annotate, use related research, then insert a citation in a word processor.",
      researchNext:
        "You can now use the Walkthrough for page-level details, the Engine for the mathematics, and the Arena for a real comparison campaign.",
      boundary:
        "This prototype is local-only: no sync, no collaboration, no word-processor add-in, and no PDF annotations. The workflow transfers; the missing conveniences are deliberate scope boundaries.",
    },
  },
];

export function courseById(id: string): JourneyCourse | undefined {
  return JOURNEY_COURSES.find((course) => course.id === id);
}

export function nextCourse(course: JourneyCourse): JourneyCourse | undefined {
  return JOURNEY_COURSES.find((entry) => entry.number === course.number + 1);
}
