import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Compass,
  Layers,
  RotateCcw,
} from "lucide-react";

import {
  JOURNEY_COURSES,
  JOURNEY_STAGES,
  nextCourse,
  type JourneyCourse,
  type JourneyStageId,
} from "../../data/journey";
import {
  coursePercent,
  firstIncompleteStage,
  nextStageId,
  previousStageId,
  progressFor,
  readJourneyProgress,
  withQuizResult,
  withStage,
  withoutCourse,
  writeJourneyProgress,
  type JourneyProgress,
} from "../../utils/journey";
import { Button, PageShell } from "../../components/ui";
import { JOURNEY_STAGE_ICONS } from "./journeyIcons";
import { ConceptStage, DemoStage, WrapStage } from "./journeyStages";
import SimulationStage from "./journeySimulation";
import QuizStage from "./journeyQuiz";
import "./journey.css";

function scrollToStage() {
  window.requestAnimationFrame(() => {
    document
      .getElementById("journey-stage")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

export default function JourneyCourse({ course }: { course: JourneyCourse }) {
  const [progress, setProgress] = useState<JourneyProgress>(readJourneyProgress);
  const [confirmReset, setConfirmReset] = useState(false);
  const [stage, setStage] = useState<JourneyStageId>(() => {
    const saved = readJourneyProgress();
    return firstIncompleteStage(progressFor(saved, course.id));
  });
  const railRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    writeJourneyProgress(progress);
  }, [progress]);

  /* On a phone the rail scrolls sideways; keep the current stage in
     view when the course opens in the middle of the path. Only the
     rail moves — the page must stay on the stage panel. */
  useEffect(() => {
    const rail = railRef.current;
    const active = rail?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!rail || !active) return;

    const railBox = rail.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    const delta =
      activeBox.left -
      railBox.left -
      (rail.clientWidth - activeBox.width) / 2;

    rail.scrollTo({ left: rail.scrollLeft + delta, behavior: "smooth" });
  }, [stage]);

  const courseState = progressFor(progress, course.id);
  const percent = coursePercent(courseState);
  const complete = percent === 100;
  const next = nextCourse(course);
  const currentIndex = JOURNEY_STAGES.findIndex((entry) => entry.id === stage);

  function commit(nextProgress: JourneyProgress) {
    setProgress(nextProgress);
  }

  function completeStage(stageId: JourneyStageId) {
    setProgress((previous) => withStage(previous, course.id, stageId));
  }

  function recordQuiz(score: number, total: number) {
    setProgress((previous) =>
      withQuizResult(previous, course.id, score, total)
    );
  }

  function goTo(nextStage: JourneyStageId | null) {
    if (!nextStage) return;
    setStage(nextStage);
    scrollToStage();
  }

  function resetCourse() {
    if (
      !window.confirm(
        `Reset "${course.title}" and its quiz score in this browser? The other courses are untouched.`
      )
    ) {
      return;
    }

    commit(withoutCourse(progress, course.id));
    setStage("concept");
  }

  const previous = previousStageId(stage);
  const following = nextStageId(stage);

  return (
    <PageShell className="jr-page">
      <div className="jr-course-head">
        <Link to="/journey" className="jr-back">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All courses
        </Link>

        <div className="jr-course-heading">
          <div className="jr-course-heading-top">
            <span className="jr-level" data-level={course.level.toLowerCase()}>
              {course.level}
            </span>
            <span className="jr-duration">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {course.duration}
            </span>
            <span className="jr-course-number">
              Course {course.number} of {JOURNEY_COURSES.length}
            </span>
          </div>

          <h1>{course.title}</h1>
          <p className="jr-course-subtitle">{course.subtitle}</p>
          <p className="jr-course-intro">{course.summary}</p>

          <div className="jr-course-tags">
            {course.tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>

          <div className="jr-course-objectives">
            <p className="jr-kicker">You'll be able to</p>
            <ul className="jr-objectives">
              {course.objectives.map((objective) => (
                <li key={objective}>{objective}</li>
              ))}
            </ul>
            <p className="jr-prereq">
              <strong>Before you start:</strong> {course.prerequisite}
            </p>
            <p className="jr-objectives-note">
              The simulation lets you practice these; the quiz checks them.
            </p>
          </div>
        </div>

        <div className="jr-head-progress">
          <div className="jr-head-progress-top">
            <span>Course progress</span>
            <strong>{percent}%</strong>
          </div>
          <div
            className="jr-course-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Course progress"
          >
            <span style={{ width: `${percent}%` }} />
          </div>
          <span className="jr-head-progress-note">
            {complete
              ? "Every stage is complete."
              : `${JOURNEY_STAGES.filter((entry) => courseState.stages[entry.id]).length} of 5 stages complete`}
          </span>
        </div>
      </div>

      {complete && (
        <div className="jr-complete-banner" role="status">
          <span className="jr-complete-icon" aria-hidden="true">
            <Check className="h-5 w-5" />
          </span>
          <div>
            <strong>Course complete.</strong>{" "}
            {courseState.quizScore !== null && courseState.quizTotal !== null
              ? `Best quiz: ${courseState.quizScore}/${courseState.quizTotal}.`
              : "The quiz is complete."}{" "}
            {next
              ? "The next course is waiting."
              : "You have reached the end of the journey."}
          </div>
          {next ? (
            <Link
              to={`/journey/${next.id}`}
              className="jr-complete-link"
            >
              Next course · {next.title}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link to="/journey" className="jr-complete-link">
              Back to the curriculum
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      <nav className="jr-stage-rail" aria-label="Course stages" ref={railRef}>
        {JOURNEY_STAGES.map((entry, index) => {
          const Icon = JOURNEY_STAGE_ICONS[entry.id];
          const done = courseState.stages[entry.id] === true;
          const current = entry.id === stage;

          return (
            <button
              type="button"
              key={entry.id}
              className="jr-stage-tab"
              data-state={done ? "done" : current ? "current" : "todo"}
              aria-current={current ? "step" : undefined}
              onClick={() => goTo(entry.id)}
            >
              <span className="jr-stage-tab-icon">
                {done ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Icon className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <span className="jr-stage-tab-copy">
                <span className="jr-stage-tab-kicker">Stage {index + 1}</span>
                <strong>{entry.label}</strong>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="jr-course-layout">
        <main className="jr-course-main">
          <section
            id="journey-stage"
            className="jr-stage-panel"
            data-stage={stage}
            aria-labelledby="jr-stage-title"
          >
            <header className="jr-stage-head">
              <div>
                <p className="jr-kicker">
                  Stage {currentIndex + 1} of {JOURNEY_STAGES.length}
                </p>
                <h2 id="jr-stage-title">
                  {JOURNEY_STAGES[currentIndex].label}
                </h2>
                <p>{JOURNEY_STAGES[currentIndex].description}</p>
              </div>
              {courseState.stages[stage] ? (
                <span className="jr-stage-done">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Completed
                </span>
              ) : (
                <span className="jr-stage-status">In this course</span>
              )}
            </header>

            {stage === "concept" && (
              <ConceptStage
                course={course}
                complete={courseState.stages.concept === true}
                onComplete={() => completeStage("concept")}
                onNext={() => goTo("demo")}
              />
            )}

            {stage === "demo" && (
              <DemoStage
                course={course}
                complete={courseState.stages.demo === true}
                onComplete={() => completeStage("demo")}
                onNext={() => goTo("simulation")}
              />
            )}

            {stage === "simulation" && (
              <SimulationStage
                course={course}
                complete={courseState.stages.simulation === true}
                onSolved={() => completeStage("simulation")}
                onNext={() => goTo("quiz")}
              />
            )}

            {stage === "quiz" && (
              <QuizStage
                course={course}
                complete={courseState.stages.quiz === true}
                bestScore={courseState.quizScore}
                bestTotal={courseState.quizTotal}
                onResult={recordQuiz}
                onNext={() => goTo("wrap")}
              />
            )}

            {stage === "wrap" && (
              <WrapStage
                course={course}
                complete={complete}
                nextCourse={next}
                onComplete={() => completeStage("wrap")}
              />
            )}

            <footer className="jr-stage-foot">
              <div>
                {previous && (
                  <button
                    type="button"
                    className="jr-stage-nav"
                    onClick={() => goTo(previous)}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Previous stage
                  </button>
                )}
              </div>

              <div>
                {following && !courseState.stages[stage] && (
                  <span className="jr-stage-nav-note">
                    Finish this stage to continue.
                  </span>
                )}
                {following && (
                  <button
                    type="button"
                    className="jr-stage-nav"
                    onClick={() => goTo(following)}
                    disabled={!courseState.stages[stage]}
                  >
                    Next stage
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </footer>
          </section>
        </main>

        <aside className="jr-course-aside" aria-label="Course map">
          <section className="jr-aside-card">
            <p className="jr-kicker">Course map</p>
            <h2>Your path</h2>

            <ol className="jr-map-list">
              {JOURNEY_STAGES.map((entry, index) => {
                const Icon = JOURNEY_STAGE_ICONS[entry.id];
                const done = courseState.stages[entry.id] === true;
                const current = entry.id === stage;

                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="jr-map-row"
                      data-state={done ? "done" : current ? "current" : "todo"}
                      onClick={() => goTo(entry.id)}
                    >
                      <span className="jr-map-node">
                        {done ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </span>
                      <span>
                        {index + 1}. {entry.label}
                      </span>
                      {current && <em>Now</em>}
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="jr-map-quiz">
              <span>Quiz best</span>
              <strong>
                {courseState.quizScore !== null && courseState.quizTotal !== null
                  ? `${courseState.quizScore}/${courseState.quizTotal}`
                  : "—"}
              </strong>
            </div>

            <Button
              type="button"
              variant="quiet"
              className="jr-reset-course"
              onClick={() => setConfirmReset(true)}
              disabled={percent === 0 && courseState.quizScore === null}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset course progress
            </Button>

            {confirmReset && (
              <div
                className="jr-reset-confirm"
                role="group"
                aria-live="polite"
                aria-label="Confirm resetting course progress"
                aria-describedby="jr-reset-copy"
              >
                <p id="jr-reset-copy">
                  Reset all five stages and the quiz best for this course?
                  This only clears progress saved in this browser.
                </p>
                <div className="jr-reset-actions">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setConfirmReset(false)}
                  >
                    Keep progress
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => {
                      resetCourse();
                      setConfirmReset(false);
                    }}
                  >
                    Reset course
                  </Button>
                </div>
              </div>
            )}

            <div className="jr-aside-facts">
              <span>
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                {JOURNEY_STAGES.length} stages
              </span>
              <span>
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {course.duration}
              </span>
              <span>
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                {course.level}
              </span>
            </div>

            <Link
              to={next ? `/journey/${next.id}` : "/journey"}
              className="jr-aside-map-link"
            >
              {next ? "Skip to next course" : "Back to curriculum"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
