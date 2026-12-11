/**
 * JOURNEY PROGRESS — the course player's browser-local state.
 *
 * A course is complete when all five stages are marked. The quiz keeps
 * the best score across retakes; the stage itself is complete after the
 * first submission so a learner is never trapped by a low score.
 */

import {
  JOURNEY_COURSES,
  JOURNEY_STAGES,
  courseById,
  type JourneyStageId,
} from "../data/journey.ts";

export interface CourseProgress {
  stages: Partial<Record<JourneyStageId, boolean>>;
  quizScore: number | null;
  quizTotal: number | null;
  completedAt: string | null;
}

export type JourneyProgress = Record<string, CourseProgress>;

const STORAGE_KEY = "paperrec_journey_progress_v1";
const STAGE_IDS = JOURNEY_STAGES.map((stage) => stage.id);

export function emptyCourseProgress(): CourseProgress {
  return { stages: {}, quizScore: null, quizTotal: null, completedAt: null };
}

/* ---------- reading and writing ---------- */

function sanitizeCourseProgress(raw: unknown): CourseProgress {
  const progress = emptyCourseProgress();

  if (!raw || typeof raw !== "object") return progress;

  const value = raw as Record<string, unknown>;
  const stages = value.stages;

  if (stages && typeof stages === "object") {
    STAGE_IDS.forEach((stage) => {
      if ((stages as Record<string, unknown>)[stage] === true) {
        progress.stages[stage] = true;
      }
    });
  }

  const score = value.quizScore;
  const total = value.quizTotal;

  if (
    typeof score === "number" &&
    Number.isInteger(score) &&
    score >= 0 &&
    typeof total === "number" &&
    Number.isInteger(total) &&
    total > 0
  ) {
    progress.quizScore = Math.min(score, total);
    progress.quizTotal = total;
  }

  if (typeof value.completedAt === "string" && value.completedAt) {
    progress.completedAt = value.completedAt;
  }

  // Derive the completion stamp from the stages, so a hand-edited
  // object cannot claim a completed course with four checked stages.
  if (!allStagesComplete(progress)) progress.completedAt = null;
  else if (!progress.completedAt) progress.completedAt = new Date().toISOString();

  return progress;
}

export function sanitizeJourneyProgress(raw: unknown): JourneyProgress {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const parsed = raw as Record<string, unknown>;
  const progress: JourneyProgress = {};

  JOURNEY_COURSES.forEach((course) => {
    const candidate = parsed[course.id];
    if (candidate && typeof candidate === "object") {
      progress[course.id] = sanitizeCourseProgress(candidate);
    }
  });

  return progress;
}

export function readJourneyProgress(): JourneyProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return sanitizeJourneyProgress(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function writeJourneyProgress(progress: JourneyProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Private-mode storage can fail; the course still works in memory.
  }
}

/* ---------- queries ---------- */

export function progressFor(
  progress: JourneyProgress,
  courseId: string
): CourseProgress {
  return progress[courseId] ?? emptyCourseProgress();
}

export function completedStages(course: CourseProgress): number {
  return STAGE_IDS.filter((stage) => course.stages[stage] === true).length;
}

export function allStagesComplete(course: CourseProgress): boolean {
  return completedStages(course) === STAGE_IDS.length;
}

export function coursePercent(course: CourseProgress): number {
  return Math.round((completedStages(course) / STAGE_IDS.length) * 100);
}

export function courseComplete(
  progress: JourneyProgress,
  courseId: string
): boolean {
  return allStagesComplete(progressFor(progress, courseId));
}

export function firstIncompleteStage(course: CourseProgress): JourneyStageId {
  const missing = STAGE_IDS.find((stage) => course.stages[stage] !== true);
  return missing ?? "concept";
}

export function nextStageId(
  stage: JourneyStageId
): JourneyStageId | null {
  const index = STAGE_IDS.indexOf(stage);
  return index >= 0 && index < STAGE_IDS.length - 1
    ? STAGE_IDS[index + 1]
    : null;
}

export function previousStageId(
  stage: JourneyStageId
): JourneyStageId | null {
  const index = STAGE_IDS.indexOf(stage);
  return index > 0 ? STAGE_IDS[index - 1] : null;
}

export function journeyStats(progress: JourneyProgress): {
  coursesComplete: number;
  stagesComplete: number;
  totalCourses: number;
  totalStages: number;
} {
  let coursesComplete = 0;
  let stagesComplete = 0;

  JOURNEY_COURSES.forEach((course) => {
    const courseState = progressFor(progress, course.id);
    const completed = completedStages(courseState);
    stagesComplete += completed;
    if (completed === STAGE_IDS.length) coursesComplete += 1;
  });

  return {
    coursesComplete,
    stagesComplete,
    totalCourses: JOURNEY_COURSES.length,
    totalStages: JOURNEY_COURSES.length * STAGE_IDS.length,
  };
}

/* ---------- mutations ---------- */

export function withStage(
  progress: JourneyProgress,
  courseId: string,
  stage: JourneyStageId
): JourneyProgress {
  if (!courseById(courseId)) return progress;

  const current = progressFor(progress, courseId);
  const next: CourseProgress = {
    ...current,
    stages: { ...current.stages, [stage]: true },
  };

  if (allStagesComplete(next) && !next.completedAt) {
    next.completedAt = new Date().toISOString();
  }

  return { ...progress, [courseId]: next };
}

export function withQuizResult(
  progress: JourneyProgress,
  courseId: string,
  score: number,
  total: number
): JourneyProgress {
  if (!courseById(courseId) || total <= 0) return progress;

  const current = progressFor(progress, courseId);
  const best =
    current.quizScore === null ? score : Math.max(current.quizScore, score);
  const next: CourseProgress = {
    ...current,
    stages: { ...current.stages, quiz: true },
    quizScore: Math.min(best, total),
    quizTotal: total,
  };

  if (allStagesComplete(next) && !next.completedAt) {
    next.completedAt = new Date().toISOString();
  }

  return { ...progress, [courseId]: next };
}

export function withoutCourse(
  progress: JourneyProgress,
  courseId: string
): JourneyProgress {
  const next = { ...progress };
  delete next[courseId];
  return next;
}
