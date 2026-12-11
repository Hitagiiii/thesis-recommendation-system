/**
 * QUESTIONNAIRE — scoring and export helpers.
 *
 * Everything here is pure so it can be unit-tested with Node's type
 * stripping (see frontend/scripts/questionnaire.test.mjs). The page
 * only supplies ratings and persisted response records.
 *
 * The study's analysis plan (Chapter III) asks for a weighted mean and
 * a standard deviation per criterion, interpreted with the five-level
 * Table 5 scale. Items are equally weighted, so a criterion's mean is
 * the average of the respondents' own section means. The SD is the
 * sample SD of those respondent means, which is the "consistency
 * across participants" reading in the chapter.
 */

import {
  INTERPRETATION_BANDS,
  instrumentById,
  type InstrumentId,
  type InterpretationBand,
  type QuestionnaireInstrument,
  type QuestionnaireItem,
  type QuestionnaireSection,
} from "../data/questionnaire.ts";

export const MIN_RATING = 1;
export const MAX_RATING = 10;

export type Ratings = Record<string, number>;

export interface ResponseRecord {
  id: string;
  submittedAt: string;
  instrument: InstrumentId;
  participantCode: string;
  ratings: Ratings;
  comments: string;
}

export interface ScoreSummary {
  /** Number of respondents with at least one answer in the scope. */
  n: number;
  mean: number | null;
  /** Sample SD across respondent means; null when n < 2. */
  sd: number | null;
}

/* ---------- numeric helpers ---------- */

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function sampleStandardDeviation(values: number[]): number | null {
  if (values.length < 2) return null;

  const mean = average(values);
  if (mean === null) return null;

  const squared = values.reduce(
    (total, value) => total + (value - mean) ** 2,
    0
  );

  return Math.sqrt(squared / (values.length - 1));
}

export function interpretMean(mean: number | null): InterpretationBand | null {
  if (mean === null || Number.isNaN(mean)) return null;

  const value = Math.min(MAX_RATING, Math.max(MIN_RATING, round2(mean)));

  return (
    INTERPRETATION_BANDS.find((band) => value >= band.min) ??
    INTERPRETATION_BANDS[INTERPRETATION_BANDS.length - 1]
  );
}

/* ---------- reading a single response ---------- */

function validValue(value: number | undefined): number | null {
  if (
    value === undefined ||
    !Number.isInteger(value) ||
    value < MIN_RATING ||
    value > MAX_RATING
  ) {
    return null;
  }

  return value;
}

export function sectionValues(
  ratings: Ratings,
  section: QuestionnaireSection
): number[] {
  return section.items
    .map((item) => validValue(ratings[item.id]))
    .filter((value): value is number => value !== null);
}

export function sectionMean(
  ratings: Ratings,
  section: QuestionnaireSection
): number | null {
  return average(sectionValues(ratings, section));
}

export function overallMean(
  ratings: Ratings,
  instrument: QuestionnaireInstrument
): number | null {
  const values = instrument.sections.flatMap((section) =>
    sectionValues(ratings, section)
  );

  return average(values);
}

export function completion(
  ratings: Ratings,
  instrument: QuestionnaireInstrument
): { answered: number; total: number } {
  const items = instrument.sections.flatMap((section) => section.items);
  const answered = items.filter(
    (item) => validValue(ratings[item.id]) !== null
  ).length;

  return { answered, total: items.length };
}

export function isComplete(
  ratings: Ratings,
  instrument: QuestionnaireInstrument
): boolean {
  const { answered, total } = completion(ratings, instrument);
  return answered === total;
}

/* ---------- aggregating collected responses ---------- */

export function aggregateSection(
  records: ResponseRecord[],
  section: QuestionnaireSection
): ScoreSummary {
  const respondentMeans = records
    .map((record) => sectionMean(record.ratings, section))
    .filter((value): value is number => value !== null);

  return {
    n: respondentMeans.length,
    mean: average(respondentMeans),
    sd: sampleStandardDeviation(respondentMeans),
  };
}

export function aggregateOverall(
  records: ResponseRecord[],
  instrument: QuestionnaireInstrument
): ScoreSummary {
  const respondentMeans = records
    .filter((record) => record.instrument === instrument.id)
    .map((record) => overallMean(record.ratings, instrument))
    .filter((value): value is number => value !== null);

  return {
    n: respondentMeans.length,
    mean: average(respondentMeans),
    sd: sampleStandardDeviation(respondentMeans),
  };
}

export function aggregateItem(
  records: ResponseRecord[],
  item: QuestionnaireItem
): ScoreSummary {
  const values = records
    .map((record) => validValue(record.ratings[item.id]))
    .filter((value): value is number => value !== null);

  return {
    n: values.length,
    mean: average(values),
    sd: sampleStandardDeviation(values),
  };
}

/** Counts for ratings 1..10, in that order. */
export function ratingHistogram(
  records: ResponseRecord[],
  instrument: QuestionnaireInstrument
): number[] {
  const counts = Array.from({ length: MAX_RATING }, () => 0);

  records
    .filter((record) => record.instrument === instrument.id)
    .forEach((record) => {
      instrument.sections.forEach((section) => {
        section.items.forEach((item) => {
          const value = validValue(record.ratings[item.id]);
          if (value !== null) counts[value - 1] += 1;
        });
      });
    });

  return counts;
}

/* ---------- CSV export ---------- */

function csvCell(value: string | number): string {
  const text = String(value);

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * One row per item, with the response-level fields repeated. The
 * optional overall comment appears on the response's first row only,
 * so summing the rating column never double-counts prose.
 */
export function responsesToCsv(records: ResponseRecord[]): string {
  const header = [
    "response_id",
    "submitted_at",
    "instrument",
    "respondent",
    "participant_code",
    "section_code",
    "section",
    "item_code",
    "item",
    "rating",
    "comments",
  ];

  const rows: string[][] = [];

  records.forEach((record) => {
    const instrument = instrumentById(record.instrument);
    let firstRow = true;

    instrument.sections.forEach((section) => {
      section.items.forEach((item, itemIndex) => {
        rows.push([
          record.id,
          record.submittedAt,
          instrument.name,
          instrument.respondent,
          record.participantCode,
          section.code,
          section.label,
          `${section.code}${itemIndex + 1}`,
          item.text,
          String(record.ratings[item.id] ?? ""),
          firstRow ? record.comments : "",
        ]);

        firstRow = false;
      });
    });
  });

  return [
    header.map(csvCell).join(","),
    ...rows.map((row) => row.map(csvCell).join(",")),
  ].join("\r\n");
}
