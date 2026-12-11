/**
 * QUESTIONNAIRE — the Chapter III research instrument.
 *
 * The study uses two instruments on one 10-point scale:
 *
 *   - Student end-users answer a TAM questionnaire covering perceived
 *     usefulness, perceived ease of use, attitude toward using, and
 *     behavioral intention (Davis, 1989).
 *   - IT experts answer an ISO/IEC 25010 checklist covering the nine
 *     product quality characteristics (ISO/IEC 25010:2023).
 *
 * The construct and characteristic definitions below are taken from
 * Chapter III, "Research Instrument". The item statements are written
 * for this prototype to operationalize those definitions; they are not
 * quoted from a published TAM or ISO questionnaire.
 *
 * The page that renders this data is temporary (see
 * SHOW_QUESTIONNAIRE_TAB in layouts/AppLayout.tsx).
 */

export type InstrumentId = "tam" | "iso";

export interface QuestionnaireItem {
  id: string;
  text: string;
}

export interface QuestionnaireSection {
  id: string;
  /** Short code shown on item badges, e.g. "PU" or "FS". */
  code: string;
  label: string;
  /** Compact axis label for the radar and summary rows. */
  short: string;
  /** The construct/characteristic definition from Chapter III. */
  definition: string;
  items: QuestionnaireItem[];
}

export interface QuestionnaireInstrument {
  id: InstrumentId;
  /** Full instrument name used in exports and headings. */
  name: string;
  /** Compact name for tabs. */
  shortName: string;
  /** The respondent group named in Chapter III. */
  respondent: string;
  /** One sentence describing who answers and against which model. */
  purpose: string;
  /** Endpoint anchors for the 10-point scale. */
  lowLabel: string;
  highLabel: string;
  sections: QuestionnaireSection[];
}

export interface InterpretationBand {
  id: "highly" | "moderately" | "acceptable" | "fairly" | "poorly";
  label: string;
  min: number;
  max: number;
}

/* Table 5, "Verbal Interpretation Scale" (Chapter III). Stored
   highest-first so interpretMean() can return the first band whose
   lower bound the rounded mean reaches. */
export const INTERPRETATION_BANDS: InterpretationBand[] = [
  { id: "highly", label: "Highly Acceptable", min: 8.21, max: 10 },
  { id: "moderately", label: "Moderately Acceptable", min: 6.41, max: 8.2 },
  { id: "acceptable", label: "Acceptable", min: 4.61, max: 6.4 },
  { id: "fairly", label: "Fairly Acceptable", min: 2.81, max: 4.6 },
  { id: "poorly", label: "Poorly Acceptable", min: 1, max: 2.8 },
];

/* --------------------------------------------------------------
   TAM questionnaire — student end-users
   -------------------------------------------------------------- */

const TAM_SECTIONS: QuestionnaireSection[] = [
  {
    id: "tam-pu",
    code: "PU",
    label: "Perceived usefulness",
    short: "Usefulness",
    definition:
      "Whether Re:Search helps users find relevant literature for thesis writing more efficiently and supports their research tasks.",
    items: [
      {
        id: "tam-pu-1",
        text: "Re:Search helps me find relevant literature for my thesis more quickly than keyword search alone.",
      },
      {
        id: "tam-pu-2",
        text: "The papers Re:Search recommends are relevant to the topic I am working on.",
      },
      {
        id: "tam-pu-3",
        text: "Re:Search supports the literature-search tasks I do for my thesis, such as finding related papers, authors, and topics.",
      },
      {
        id: "tam-pu-4",
        text: "Using Re:Search improves the quality of my related-literature review.",
      },
    ],
  },
  {
    id: "tam-peou",
    code: "PEOU",
    label: "Perceived ease of use",
    short: "Ease of use",
    definition:
      "How easy the system is to learn, navigate, and operate, particularly the search, repository, upload, and Arena pages.",
    items: [
      {
        id: "tam-peou-1",
        text: "It is easy to learn how to use Re:Search.",
      },
      {
        id: "tam-peou-2",
        text: "I can move between the Library, Add, and Arena pages without getting lost.",
      },
      {
        id: "tam-peou-3",
        text: "The labels, controls, and feedback make it clear what to do next.",
      },
      {
        id: "tam-peou-4",
        text: "Searching by keyword or by seed paper is easy to perform.",
      },
    ],
  },
  {
    id: "tam-atu",
    code: "ATU",
    label: "Attitude toward using",
    short: "Attitude",
    definition:
      "The user's overall disposition toward the system, including satisfaction and positive impression after using its features.",
    items: [
      {
        id: "tam-atu-1",
        text: "I have a positive impression of Re:Search after using it.",
      },
      {
        id: "tam-atu-2",
        text: "I am satisfied with how Re:Search supports literature search.",
      },
      {
        id: "tam-atu-3",
        text: "Using Re:Search is a pleasant experience.",
      },
      {
        id: "tam-atu-4",
        text: "Overall, Re:Search is a system I would speak positively about.",
      },
    ],
  },
  {
    id: "tam-bi",
    code: "BI",
    label: "Behavioral intention",
    short: "Intention",
    definition:
      "The user's willingness to use the system regularly in the future and to recommend it to others.",
    items: [
      {
        id: "tam-bi-1",
        text: "I intend to use Re:Search regularly while writing my thesis.",
      },
      {
        id: "tam-bi-2",
        text: "I would recommend Re:Search to other BSMCS students working on their thesis.",
      },
      {
        id: "tam-bi-3",
        text: "I would choose Re:Search over my usual literature-search method for future thesis work.",
      },
      {
        id: "tam-bi-4",
        text: "If Re:Search is available, I will use it for my next related-literature search.",
      },
    ],
  },
];

/* --------------------------------------------------------------
   ISO/IEC 25010 checklist — IT experts
   -------------------------------------------------------------- */

const ISO_SECTIONS: QuestionnaireSection[] = [
  {
    id: "iso-fs",
    code: "FS",
    label: "Functional suitability",
    short: "Functional",
    definition:
      "Whether the functions for importing, validating, searching, recommending, and comparing papers are complete, correct, and appropriate for thesis writers.",
    items: [
      {
        id: "iso-fs-1",
        text: "The import, validation, search, recommendation, and Arena functions are complete for thesis-writing use.",
      },
      {
        id: "iso-fs-2",
        text: "The recommendations returned for a query or seed paper are correct and appropriate.",
      },
    ],
  },
  {
    id: "iso-pe",
    code: "PE",
    label: "Performance efficiency",
    short: "Performance",
    definition:
      "Response time, loading speed, and behavior under expected use.",
    items: [
      {
        id: "iso-pe-1",
        text: "Search and recommendation results arrive within an acceptable interactive time.",
      },
      {
        id: "iso-pe-2",
        text: "Pages load quickly and the system stays responsive during expected use.",
      },
    ],
  },
  {
    id: "iso-co",
    code: "CO",
    label: "Compatibility",
    short: "Compatibility",
    definition:
      "Operation alongside common browsers and citation formats.",
    items: [
      {
        id: "iso-co-1",
        text: "The system works correctly in common browsers.",
      },
      {
        id: "iso-co-2",
        text: "The system accepts common import formats (PDF, BibTeX, RIS, and EndNote) without extra conversion.",
      },
    ],
  },
  {
    id: "iso-ic",
    code: "IC",
    label: "Interaction capability",
    short: "Interaction",
    definition:
      "Clarity of controls, labels, feedback, and error prevention.",
    items: [
      {
        id: "iso-ic-1",
        text: "Controls, labels, and feedback are clear enough to complete tasks without external help.",
      },
      {
        id: "iso-ic-2",
        text: "The interface helps prevent errors and makes recovery from mistakes clear.",
      },
    ],
  },
  {
    id: "iso-re",
    code: "RE",
    label: "Reliability",
    short: "Reliability",
    definition:
      "Consistent functioning, availability, and recovery from errors.",
    items: [
      {
        id: "iso-re-1",
        text: "The system functions consistently across repeated use.",
      },
      {
        id: "iso-re-2",
        text: "The system remains available and recovers cleanly when an error occurs.",
      },
    ],
  },
  {
    id: "iso-se",
    code: "SE",
    label: "Security",
    short: "Security",
    definition:
      "Controlled access, protection of stored data, and traceable actions.",
    items: [
      {
        id: "iso-se-1",
        text: "Access to stored papers and evaluation data is controlled.",
      },
      {
        id: "iso-se-2",
        text: "Actions that change stored records can be traced.",
      },
    ],
  },
  {
    id: "iso-ma",
    code: "MA",
    label: "Maintainability",
    short: "Maintainability",
    definition:
      "How easily the system can be analyzed, tested, modified, and updated.",
    items: [
      {
        id: "iso-ma-1",
        text: "The system can be analyzed and tested with the project's available tooling.",
      },
      {
        id: "iso-ma-2",
        text: "The system can be modified or updated without disproportionate rework.",
      },
    ],
  },
  {
    id: "iso-fl",
    code: "FL",
    label: "Flexibility",
    short: "Flexibility",
    definition:
      "Adaptation to different environments, workloads, and future extension.",
    items: [
      {
        id: "iso-fl-1",
        text: "The system adapts to different environments and expected workloads.",
      },
      {
        id: "iso-fl-2",
        text: "The system can be extended with new features or data sources.",
      },
    ],
  },
  {
    id: "iso-sa",
    code: "SA",
    label: "Safety",
    short: "Safety",
    definition:
      "Controlled behavior in the event of failure, with no harmful effects on stored data.",
    items: [
      {
        id: "iso-sa-1",
        text: "When a failure occurs, stored data remains intact.",
      },
      {
        id: "iso-sa-2",
        text: "The system avoids actions that could damage or lose user data.",
      },
    ],
  },
];

/* --------------------------------------------------------------
   The two instruments
   -------------------------------------------------------------- */

export const QUESTIONNAIRE_INSTRUMENTS: QuestionnaireInstrument[] = [
  {
    id: "tam",
    name: "Technology Acceptance Model questionnaire",
    shortName: "TAM",
    respondent: "Student end-user",
    purpose:
      "Assesses the acceptability of Re:Search through the four TAM constructs.",
    lowLabel: "Strongly disagree",
    highLabel: "Strongly agree",
    sections: TAM_SECTIONS,
  },
  {
    id: "iso",
    name: "ISO/IEC 25010 quality checklist",
    shortName: "ISO/IEC 25010",
    respondent: "IT expert",
    purpose:
      "Assesses software quality through the standard's nine product quality characteristics.",
    lowLabel: "Very poor",
    highLabel: "Excellent",
    sections: ISO_SECTIONS,
  },
];

export function instrumentById(id: InstrumentId): QuestionnaireInstrument {
  const instrument = QUESTIONNAIRE_INSTRUMENTS.find((entry) => entry.id === id);

  // The union type has exactly these two members, so this is unreachable
  // at runtime; it keeps the return type honest for calls from storage.
  if (!instrument) {
    return QUESTIONNAIRE_INSTRUMENTS[0];
  }

  return instrument;
}

export function totalItems(instrument: QuestionnaireInstrument): number {
  return instrument.sections.reduce(
    (total, section) => total + section.items.length,
    0
  );
}
