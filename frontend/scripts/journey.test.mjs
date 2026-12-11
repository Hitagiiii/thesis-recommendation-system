import test from "node:test";
import assert from "node:assert/strict";

import { JOURNEY_COURSES, JOURNEY_STAGES } from "../src/data/journey.ts";
import { shotById } from "../src/pages/walkthrough/shots.ts";
import {
  coursePercent,
  emptyCourseProgress,
  firstIncompleteStage,
  journeyStats,
  nextStageId,
  sanitizeJourneyProgress,
  withQuizResult,
  withStage,
  withoutCourse,
} from "../src/utils/journey.ts";

const COURSE = "research-library-mindset";
const CAPSTONE = "end-to-end-workflow";
const STAGES = ["concept", "demo", "simulation", "quiz", "wrap"];

function completeCourse(progress) {
  return STAGES.reduce(
    (current, stage) => withStage(current, COURSE, stage),
    progress
  );
}

test("an untouched course starts at the concept with zero percent", () => {
  const course = emptyCourseProgress();

  assert.equal(coursePercent(course), 0);
  assert.equal(firstIncompleteStage(course), "concept");
});

test("each stage advances the percent and the next incomplete stage", () => {
  let progress = {};
  progress = withStage(progress, COURSE, "concept");

  assert.equal(coursePercent(progress[COURSE]), 20);
  assert.equal(firstIncompleteStage(progress[COURSE]), "demo");
  assert.equal(nextStageId("concept"), "demo");

  progress = withStage(progress, COURSE, "demo");
  assert.equal(coursePercent(progress[COURSE]), 40);
  assert.equal(firstIncompleteStage(progress[COURSE]), "simulation");
});

test("all five stages complete the course and stamp it", () => {
  const progress = completeCourse({});
  const course = progress[COURSE];

  assert.equal(coursePercent(course), 100);
  assert.notEqual(course.completedAt, null);

  const stats = journeyStats(progress);
  assert.equal(stats.coursesComplete, 1);
  assert.equal(stats.stagesComplete, 5);
  assert.equal(stats.totalCourses, 9);
  assert.equal(stats.totalStages, 45);
});

test("the quiz keeps the best score and marks the stage", () => {
  let progress = {};

  progress = withQuizResult(progress, COURSE, 2, 3);
  assert.equal(progress[COURSE].stages.quiz, true);
  assert.equal(progress[COURSE].quizScore, 2);

  progress = withQuizResult(progress, COURSE, 1, 3);
  assert.equal(progress[COURSE].quizScore, 2, "a lower retake does not replace the best");

  progress = withQuizResult(progress, COURSE, 3, 3);
  assert.equal(progress[COURSE].quizScore, 3, "a higher retake wins");
  assert.equal(progress[COURSE].quizTotal, 3);
});

test("resetting a course leaves the others alone", () => {
  let progress = completeCourse({});
  progress = withStage(progress, CAPSTONE, "concept");

  const reset = withoutCourse(progress, COURSE);

  assert.equal(reset[COURSE], undefined);
  assert.equal(reset[CAPSTONE].stages.concept, true);
});

test("sanitize drops unknown courses and impossible values", () => {
  const sanitized = sanitizeJourneyProgress({
    [COURSE]: {
      stages: {
        concept: true,
        demo: "yes",
        simulation: true,
      },
      quizScore: 9,
      quizTotal: 3,
      completedAt: "2026-12-07T00:00:00.000Z",
    },
    "not-a-course": { stages: { concept: true } },
  });

  assert.equal(Object.keys(sanitized).length, 1);
  assert.equal(sanitized[COURSE].stages.concept, true);
  assert.equal(sanitized[COURSE].stages.demo, undefined);
  assert.equal(sanitized[COURSE].quizScore, 3, "score is clamped to the total");
  assert.equal(sanitized[COURSE].completedAt, null, "only a full course gets a stamp");
});

test("a completed five-stage record keeps its completion stamp", () => {
  const sanitized = sanitizeJourneyProgress({
    [COURSE]: {
      stages: {
        concept: true,
        demo: true,
        simulation: true,
        quiz: true,
        wrap: true,
      },
      quizScore: 3,
      quizTotal: 3,
      completedAt: "2026-12-07T00:00:00.000Z",
    },
  });

  assert.equal(sanitized[COURSE].completedAt, "2026-12-07T00:00:00.000Z");
});

test("the curriculum has the right shape and unique ids", () => {
  assert.equal(JOURNEY_COURSES.length, 9);
  assert.equal(JOURNEY_STAGES.length, 5);
  assert.equal(JOURNEY_COURSES[0].level, "Foundation");
  assert.equal(JOURNEY_COURSES.at(-1).level, "Capstone");

  const ids = JOURNEY_COURSES.map((course) => course.id);
  assert.equal(new Set(ids).size, ids.length, "course ids are unique");
  JOURNEY_COURSES.forEach((course, index) => {
    assert.equal(course.number, index + 1, `${course.id} is numbered in order`);
  });
});

test("every demo references a real screenshot", () => {
  JOURNEY_COURSES.forEach((course) => {
    course.demo.steps.forEach((step) => {
      assert.ok(
        shotById(step.shotId),
        `${course.id} demo references missing shot ${step.shotId}`
      );
    });
  });
});

test("every simulation and quiz answer points at a real option", () => {
  JOURNEY_COURSES.forEach((course) => {
    const simulation = course.simulation;
    const optionIds = new Set(
      "options" in simulation ? simulation.options.map((option) => option.id) : []
    );

    if (simulation.kind === "choice") {
      assert.ok(optionIds.has(simulation.correct), `${course.id} choice answer`);
    }

    if (simulation.kind === "multi") {
      simulation.correct.forEach((id) => {
        assert.ok(optionIds.has(id), `${course.id} multi answer ${id}`);
      });
    }

    if (simulation.kind === "classify") {
      const categories = new Set(simulation.categories.map((category) => category.id));
      simulation.items.forEach((item) => {
        assert.ok(categories.has(item.category), `${course.id} classify answer ${item.id}`);
      });
    }

    if (simulation.kind === "sequence") {
      assert.equal(
        simulation.correctOrder.length,
        simulation.steps.length,
        `${course.id} sequence length`
      );
      const stepIds = new Set(simulation.steps.map((step) => step.id));
      simulation.correctOrder.forEach((id) => {
        assert.ok(stepIds.has(id), `${course.id} sequence answer ${id}`);
      });
    }

    course.quiz.forEach((question) => {
      const ids = new Set(question.options.map((option) => option.id));
      assert.ok(ids.has(question.correct), `${course.id} ${question.id} answer`);
    });
  });
});
