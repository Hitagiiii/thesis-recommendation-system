import test from "node:test";
import assert from "node:assert/strict";

import {
  INTERPRETATION_BANDS,
  instrumentById,
} from "../src/data/questionnaire.ts";
import {
  aggregateItem,
  aggregateOverall,
  aggregateSection,
  completion,
  interpretMean,
  overallMean,
  ratingHistogram,
  responsesToCsv,
  round2,
  sampleStandardDeviation,
  sectionMean,
} from "../src/utils/questionnaire.ts";

const tam = instrumentById("tam");
const iso = instrumentById("iso");
const pu = tam.sections[0];

function response(overrides = {}) {
  return {
    id: "R-TEST0001",
    submittedAt: "2026-12-07T10:00:00.000Z",
    instrument: "tam",
    participantCode: "S-01",
    ratings: {},
    comments: "",
    ...overrides,
  };
}

test("Table 5 boundaries match the chapter", () => {
  const cases = [
    [1, "Poorly Acceptable"],
    [2.8, "Poorly Acceptable"],
    [2.81, "Fairly Acceptable"],
    [4.6, "Fairly Acceptable"],
    [4.61, "Acceptable"],
    [6.4, "Acceptable"],
    [6.41, "Moderately Acceptable"],
    [8.2, "Moderately Acceptable"],
    [8.21, "Highly Acceptable"],
    [10, "Highly Acceptable"],
  ];

  for (const [mean, label] of cases) {
    assert.equal(interpretMean(mean)?.label, label, `mean ${mean}`);
  }

  assert.equal(interpretMean(null), null);
  assert.equal(INTERPRETATION_BANDS.length, 5);
});

test("means are classified after rounding to two decimals", () => {
  assert.equal(round2(8.205), 8.21);
  assert.equal(interpretMean(8.205)?.label, "Highly Acceptable");
  assert.equal(interpretMean(8.204)?.label, "Moderately Acceptable");
});

test("sample standard deviation uses n - 1", () => {
  assert.equal(sampleStandardDeviation([]), null);
  assert.equal(sampleStandardDeviation([5]), null);
  assert.equal(sampleStandardDeviation([5, 5, 5]), 0);
  assert.equal(sampleStandardDeviation([2, 4, 6]), 2);
});

test("a section mean ignores unanswered and invalid items", () => {
  const ratings = {
    "tam-pu-1": 5,
    "tam-pu-2": 7,
    "tam-pu-3": 0,
    "tam-pu-4": 10.5,
  };

  assert.equal(sectionMean(ratings, pu), 6);
  assert.equal(
    completion({ "tam-pu-1": 5, "tam-pu-2": 7 }, tam).answered,
    2
  );
  assert.equal(completion({}, tam).total, 16);
  assert.equal(completion({}, iso).total, 18);
});

test("a complete TAM response has the expected overall mean", () => {
  const ratings = {};

  tam.sections.forEach((section) => {
    section.items.forEach((item, index) => {
      ratings[item.id] = index + 5;
    });
  });

  // Items cycle 5,6,7,8 in every section: mean 6.5.
  assert.equal(overallMean(ratings, tam), 6.5);
});

test("section aggregates average respondents and take the SD across them", () => {
  const first = response({
    ratings: { "tam-pu-1": 5, "tam-pu-2": 7 },
  });
  const second = response({
    id: "R-TEST0002",
    participantCode: "S-02",
    ratings: { "tam-pu-1": 8, "tam-pu-2": 10 },
  });

  const summary = aggregateSection([first, second], pu);

  assert.equal(summary.n, 2);
  assert.equal(summary.mean, 7.5);
  assert.ok(Math.abs(summary.sd - Math.sqrt(4.5)) < 1e-12);
});

test("overall aggregate keeps instruments separate", () => {
  const tamResponse = response({
    ratings: { "tam-pu-1": 8, "tam-pu-2": 10 },
  });
  const isoResponse = response({
    id: "R-TEST0003",
    instrument: "iso",
    ratings: { "iso-fs-1": 1, "iso-fs-2": 1 },
  });

  assert.equal(
    aggregateOverall([tamResponse, isoResponse], tam).mean,
    9
  );
  assert.equal(
    aggregateOverall([tamResponse, isoResponse], iso).mean,
    1
  );
  assert.equal(aggregateOverall([tamResponse], tam).sd, null);
});

test("item aggregates and the histogram read the same ratings", () => {
  const first = response({
    ratings: { "tam-pu-1": 5, "tam-pu-2": 7 },
  });
  const second = response({
    id: "R-TEST0002",
    ratings: { "tam-pu-1": 8, "tam-pu-2": 9 },
  });

  const item = aggregateItem([first, second], pu.items[0]);
  assert.equal(item.n, 2);
  assert.equal(item.mean, 6.5);

  const histogram = ratingHistogram([first, second], tam);
  assert.equal(histogram.length, 10);
  assert.equal(histogram[4], 1); // rating 5
  assert.equal(histogram[6], 1); // rating 7
  assert.equal(histogram[7], 1); // rating 8
  assert.equal(histogram[8], 1); // rating 9
  assert.equal(
    histogram.reduce((total, count) => total + count, 0),
    4
  );
});

test("CSV export has one row per item and escapes commas and quotes", () => {
  const ratings = {};

  tam.sections.forEach((section) => {
    section.items.forEach((item) => {
      ratings[item.id] = 10;
    });
  });

  const csv = responsesToCsv([
    response({
      ratings,
      comments: 'He said "good", really.',
    }),
  ]);

  const lines = csv.split("\r\n");

  assert.equal(lines.length, 17); // header + 16 TAM items
  assert.match(lines[0], /^response_id,submitted_at,instrument,respondent/);
  assert.ok(csv.includes('"He said ""good"", really."'));
  assert.equal(lines.filter((line) => line.includes("He said")).length, 1);
  assert.ok(csv.includes("Technology Acceptance Model questionnaire"));
});
