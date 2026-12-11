/**
 * RESEARCH PROTOCOL — the fixed Chapter III Arena campaign.
 *
 * The six classes are the repository's largest MSC2020 classes at the
 * time of the study. One free-text query and one seed paper per class,
 * each at top-k 5, 10 and 15, gives 6 × 2 × 3 = 36 tagged runs.
 *
 * The seed paper ids are the researchers' class representatives, chosen
 * before data collection. The runner records the exact titles and
 * reference counts in the campaign manifest; these values are only the
 * in-app protocol summary.
 */

export const CAMPAIGN_PREFIX = "campaign-20261208";

export const CAMPAIGN_TOP_K = [5, 10, 15] as const;

export interface CampaignClass {
  id: string;
  label: string;
  query: string;
  seedPaperId: number;
  seedTitle: string;
}

export const CAMPAIGN_CLASSES: CampaignClass[] = [
  {
    id: "msc90",
    label: "Operations research, mathematical programming (MSC 90)",
    query: "influencer marketing advertising disclosure brand loyalty",
    seedPaperId: 145,
    seedTitle:
      "Influencer endorsements: How advertising disclosure and source credibility affect consumer",
  },
  {
    id: "msc91",
    label:
      "Game theory, economics, finance, and other social and behavioral sciences (MSC 91)",
    query: "consumer purchase intention brand experience social networks",
    seedPaperId: 130,
    seedTitle:
      "Testing model of purchase intention for fast food in Mexico: How do consumers react to food",
  },
  {
    id: "msc62",
    label: "Statistics (MSC 62)",
    query:
      "structural equation modeling partial least squares discriminant validity",
    seedPaperId: 205,
    seedTitle:
      "A new criterion for assessing discriminant validity in variance-based structural equation modeling",
  },
  {
    id: "msc68",
    label: "Computer science (MSC 68)",
    query: "deep learning neural networks information retrieval",
    seedPaperId: 180,
    seedTitle: "Attention Is All You Need",
  },
  {
    id: "msc15",
    label: "Linear and multilinear algebra; matrix theory (MSC 15)",
    query: "low-rank matrix completion eigenvalues",
    seedPaperId: 27,
    seedTitle: "Low-Rank Matrix Completion Theory via Plücker Coordinates",
  },
  {
    id: "msc05",
    label: "Combinatorics (MSC 05)",
    query: "graph coloring hamiltonian cycles",
    seedPaperId: 5,
    seedTitle: "Common graphs with arbitrary chromatic number",
  },
];

export const CAMPAIGN_RUN_COUNT =
  CAMPAIGN_CLASSES.length * 2 * CAMPAIGN_TOP_K.length;

/**
 * The Lab sweep recorded in the same campaign bundle. The grid best is
 * exploratory; the held-out check is the defensible finding. Kept here
 * as the campaign record so the Research view can show the Lab result
 * beside the Arena and Tournament evidence.
 */
export const CAMPAIGN_SWEEP = {
  queries: 100,
  metric: "nDCG@10",
  bestBlend: "S-BERT 50 / Metadata 50",
  bestMean: 0.2514,
  heldoutMean: 0.2638,
  heldoutLo: 0.2001,
  heldoutHi: 0.3308,
  heldoutQueries: 50,
  clearWins: [
    "TF-IDF",
    "TF-IDF + S-BERT",
    "TF-IDF + Metadata",
    "TF-IDF + S-BERT + Metadata",
  ],
} as const;
