import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Clock,
  Compass,
  RotateCcw,
  Sparkles,
} from "lucide-react";

import {
  JOURNEY_COURSES,
  JOURNEY_STAGES,
  type JourneyCourse,
} from "../../data/journey";
import {
  courseComplete,
  coursePercent,
  journeyStats,
  progressFor,
  readJourneyProgress,
  writeJourneyProgress,
  type JourneyProgress,
} from "../../utils/journey";
import { Button, PageHeader, PageShell } from "../../components/ui";
import { JOURNEY_STAGE_ICONS } from "./journeyIcons";
import "./journey.css";

function CourseCard({
  course,
  progress,
}: {
  course: JourneyCourse;
  progress: JourneyProgress;
}) {
  const state = progressFor(progress, course.id);
  const percent = coursePercent(state);
  const complete = courseComplete(progress, course.id);
  const started = percent > 0;

  return (
    <li
      className="jr-course"
      data-level={course.level.toLowerCase()}
      data-complete={complete || undefined}
      data-capstone={course.level === "Capstone" || undefined}
    >
      <span className="jr-course-node" aria-hidden="true">
        {complete ? <Check className="h-4 w-4" /> : course.number}
      </span>

      <div className="jr-course-body">
        <div className="jr-course-top">
          <div className="jr-course-badges">
            <span className="jr-level">{course.level}</span>
            <span className="jr-duration">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {course.duration}
            </span>
          </div>

          <span className="jr-course-state">
            {complete
              ? "Complete"
              : started
                ? `${percent}% done`
                : "Not started"}
          </span>
        </div>

        <h3>
          <Link to={`/journey/${course.id}`}>{course.title}</Link>
        </h3>

        <p className="jr-course-subtitle">{course.subtitle}</p>
        <p className="jr-course-summary">{course.summary}</p>

        <div className="jr-course-tags" aria-label="Topics">
          {course.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>

        <div className="jr-course-progress">
          <div
            className="jr-course-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label={`${course.title} progress`}
          >
            <span style={{ width: `${percent}%` }} />
          </div>

          <Link
            to={`/journey/${course.id}`}
            className="jr-course-cta"
            aria-label={`${complete ? "Review" : started ? "Continue" : "Start"} ${course.title}`}
          >
            {complete ? "Review" : started ? "Continue" : "Start"}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </li>
  );
}

export default function JourneyCurriculum() {
  const [progress, setProgress] = useState<JourneyProgress>(readJourneyProgress);
  const stats = journeyStats(progress);

  const nextCourse =
    JOURNEY_COURSES.find(
      (course) => !courseComplete(progress, course.id)
    ) ?? JOURNEY_COURSES[JOURNEY_COURSES.length - 1];

  function resetAll() {
    if (
      !window.confirm(
        "Reset every course and quiz score in this browser? This cannot be undone."
      )
    ) {
      return;
    }

    const empty: JourneyProgress = {};
    writeJourneyProgress(empty);
    setProgress(empty);
  }

  return (
    <PageShell className="jr-page">
      <PageHeader
        eyebrow="Reference-manager workflow"
        title="The research journey"
        description="Learn the reference-management workflow a thesis needs: capture sources, trust the record, organize the library, read for evidence, discover related work, compare pipelines, and cite. Nine short courses, one capstone, every one practiced inside Re:Search."
        icon={<Compass className="h-3.5 w-3.5" />}
        action={
          <Link
            to={`/journey/${nextCourse.id}`}
            className="ui-button ui-button-primary"
          >
            {stats.coursesComplete === 0
              ? "Start the first course"
              : stats.coursesComplete === stats.totalCourses
                ? "Review the capstone"
                : "Continue where I left off"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />

      <section className="jr-hero" aria-label="How the journey works">
        <div className="jr-hero-copy">
          <p className="jr-hero-kicker">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            One course per topic · five stages each
          </p>
          <div className="jr-flow" aria-label="Course flow">
            {JOURNEY_STAGES.map((stage, index) => {
              const Icon = JOURNEY_STAGE_ICONS[stage.id];

              return (
                <div className="jr-flow-step" key={stage.id}>
                  <span className="jr-flow-icon">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>{stage.label}</span>
                  {index < JOURNEY_STAGES.length - 1 && (
                    <ArrowRight
                      className="jr-flow-arrow h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
          <p className="jr-hero-note">
            Concept explains the idea, the demo shows the real screens, the
            simulation makes you do it, the quiz checks the idea, and the
            wrap-up tells you what to try next. There are no real library
            changes in a simulation.
          </p>
        </div>

        <div className="jr-hero-stats">
          <div className="jr-stat">
            <span>Courses</span>
            <strong>
              {stats.coursesComplete}
              <em>/{stats.totalCourses}</em>
            </strong>
            <small>complete</small>
          </div>
          <div className="jr-stat">
            <span>Stages</span>
            <strong>
              {stats.stagesComplete}
              <em>/{stats.totalStages}</em>
            </strong>
            <small>finished</small>
          </div>
          <div className="jr-stat">
            <span>Ends with</span>
            <strong className="jr-stat-text">Capstone</strong>
            <small>end-to-end workflow</small>
          </div>
        </div>
      </section>

      <div className="jr-curriculum">
        <section className="jr-curriculum-main" aria-labelledby="jr-curriculum-title">
          <div className="jr-curriculum-head">
            <div>
              <p className="jr-kicker">Curriculum</p>
              <h2 id="jr-curriculum-title">Nine courses, one loop</h2>
            </div>
            <span className="jr-curriculum-count">
              {stats.totalCourses} courses · {stats.totalStages} stages
            </span>
          </div>

          <ol className="jr-course-list">
            {JOURNEY_COURSES.map((course) => (
              <CourseCard
                course={course}
                progress={progress}
                key={course.id}
              />
            ))}
          </ol>
        </section>

        <aside className="jr-curriculum-aside">
          <section className="jr-aside-card" aria-labelledby="jr-how-title">
            <p className="jr-kicker">Every course</p>
            <h2 id="jr-how-title">The five stages</h2>
            <ol className="jr-stage-list">
              {JOURNEY_STAGES.map((stage, index) => {
                const Icon = JOURNEY_STAGE_ICONS[stage.id];

                return (
                  <li key={stage.id}>
                    <span className="jr-aside-stage-icon">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <strong>
                        {index + 1}. {stage.label}
                      </strong>
                      <p>{stage.description}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="jr-aside-card" aria-labelledby="jr-transfer-title">
            <p className="jr-kicker">Transferable habits</p>
            <h2 id="jr-transfer-title">Conventional workflow → Re:Search</h2>
            <p>
              The vocabulary is the conventional workflow's; the screens are
              Re:Search's. Every course maps the terms as it goes: the full
              library → Repository, collections → folders, details → Inspector,
              reader notes → Notes tab, citation plugin → Copy as / Export.
            </p>
            <p className="jr-aside-note">
              The habits travel to any reference manager. The screens and
              boundaries in this course are Re:Search's own.
            </p>
          </section>

          <section className="jr-aside-card" aria-labelledby="jr-local-title">
            <p className="jr-kicker">Your progress</p>
            <h2 id="jr-local-title">Local to this browser</h2>
            <p>
              Stage checks and quiz bests are saved in this browser only. No
              account, no server, no sync — the same local boundary as the rest
              of the prototype.
            </p>
            <Button
              type="button"
              variant="quiet"
              onClick={resetAll}
              disabled={
                stats.stagesComplete === 0 && stats.coursesComplete === 0
              }
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset all progress
            </Button>
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
