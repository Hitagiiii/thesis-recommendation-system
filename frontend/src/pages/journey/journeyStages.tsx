import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ExternalLink,
  Flag,
  GraduationCap,
  Lightbulb,
  Quote,
  Target,
} from "lucide-react";

import {
  JOURNEY_LOOP,
  type JourneyCourse,
} from "../../data/journey";
import { shotById, shotUrl } from "../walkthrough/shots";
import { useLightbox, type LightboxItem } from "../walkthrough/lightbox";
import { Button } from "../../components/ui";

export function ConceptStage({
  course,
  complete,
  onComplete,
  onNext,
}: {
  course: JourneyCourse;
  complete: boolean;
  onComplete: () => void;
  onNext: () => void;
}) {
  function advance() {
    onComplete();
    onNext();
  }

  return (
    <div className="jr-concept">
      <div className="jr-loop" aria-label="The research loop">
        {JOURNEY_LOOP.map((step, index) => {
          const active = course.loopStep === index || course.loopStep === null;

          return (
            <div
              className="jr-loop-step"
              data-active={active || undefined}
              key={step}
            >
              <span>{index + 1}</span>
              <strong>{step}</strong>
              {index < JOURNEY_LOOP.length - 1 && (
                <ArrowRight className="jr-loop-arrow h-3 w-3" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      <p className="jr-concept-lead">{course.concept.lead}</p>

      <div className="jr-concept-grid">
        {course.concept.bullets.map((bullet, index) => (
          <div className="jr-concept-card" key={bullet.title}>
            <span className="jr-concept-num">{String(index + 1).padStart(2, "0")}</span>
            <h3>{bullet.title}</h3>
            <p>{bullet.body}</p>
          </div>
        ))}
      </div>

      <section className="jr-mapping" aria-labelledby="jr-mapping-title">
        <div className="jr-mapping-head">
          <p className="jr-kicker">Translation</p>
          <h3 id="jr-mapping-title">Conventional workflow → Re:Search</h3>
        </div>
        <div className="jr-mapping-table" role="table" aria-label="Conventional workflow terms and their Re:Search equivalents">
          <div className="jr-mapping-row jr-mapping-row-head" role="row">
            <span role="columnheader">Conventional habit</span>
            <span role="columnheader">In Re:Search</span>
          </div>
          {course.concept.mapping.map((row) => (
            <div
              className="jr-mapping-row"
              data-boundary={row.boundary || undefined}
              role="row"
              key={`${row.familiar}-${row.research}`}
            >
              <span role="cell">{row.familiar}</span>
              <span role="cell">
                {row.research}
                {row.boundary && <em>Boundary</em>}
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="jr-callouts">
        <div className="jr-callout jr-callout-habit">
          <span className="jr-callout-icon" aria-hidden="true">
            <GraduationCap className="h-4 w-4" />
          </span>
          <div>
            <p className="jr-kicker">Conventional habit</p>
            <p>{course.concept.familiarHabit}</p>
          </div>
        </div>
        <div className="jr-callout jr-callout-move">
          <span className="jr-callout-icon" aria-hidden="true">
            <Target className="h-4 w-4" />
          </span>
          <div>
            <p className="jr-kicker">Research move</p>
            <p>{course.concept.researchMove}</p>
          </div>
        </div>
      </div>

      <div className="jr-stage-cta">
        <div>
          <p className="jr-cta-note">
            {complete
              ? "Concept completed. The demo is next."
              : "Next: see the same idea on the real screens."}
          </p>
        </div>
        <Button type="button" onClick={advance}>
          Continue to the demo
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export function DemoStage({
  course,
  complete,
  onComplete,
  onNext,
}: {
  course: JourneyCourse;
  complete: boolean;
  onComplete: () => void;
  onNext: () => void;
}) {
  const [step, setStep] = useState(0);
  const { open, element } = useLightbox();
  const current = course.demo.steps[step];
  const shot = shotById(current.shotId);
  const last = step === course.demo.steps.length - 1;

  const items: LightboxItem[] = course.demo.steps
    .map((entry) => {
      const image = shotById(entry.shotId);
      if (!image) return null;

      return {
        title: image.title,
        caption: image.caption,
        src: shotUrl(entry.shotId),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  function advance() {
    onComplete();
    onNext();
  }

  return (
    <div className="jr-demo">
      <p className="jr-demo-intro">{course.demo.intro}</p>

      <div className="jr-demo-live">
        <Link to={course.demo.livePath} className="jr-demo-live-link">
          {course.demo.liveLabel}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <span>
          The captures come from the Walkthrough catalog; the live screen is
          the current source of truth for labels.
        </span>
      </div>

      <div className="jr-demo-frame">
        <div className="jr-demo-chrome" aria-hidden="true">
          <span />
          <span />
          <span />
          <em>Re:Search · {current.title}</em>
        </div>

        <button
          type="button"
          className="jr-demo-image-button"
          onClick={(event) => open(items, step, event.currentTarget)}
          aria-label={`Open ${shot?.title ?? "screenshot"} full screen`}
        >
          <img
            src={shotUrl(current.shotId)}
            alt={shot?.title ?? current.title}
            loading="lazy"
          />
          <span className="jr-demo-zoom">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Full screen
          </span>
        </button>

        <div className="jr-demo-caption">
          <div>
            <p className="jr-kicker">
              Step {step + 1} of {course.demo.steps.length}
            </p>
            <h3>{current.title}</h3>
            <p>{current.caption}</p>
          </div>

          <div className="jr-demo-controls">
            <button
              type="button"
              className="jr-demo-arrow"
              onClick={() => setStep((value) => Math.max(0, value - 1))}
              disabled={step === 0}
              aria-label="Previous demo step"
            >
              ←
            </button>
            <button
              type="button"
              className="jr-demo-arrow"
              onClick={() =>
                setStep((value) =>
                  Math.min(course.demo.steps.length - 1, value + 1)
                )
              }
              disabled={last}
              aria-label="Next demo step"
            >
              →
            </button>
          </div>
        </div>
      </div>

      <div className="jr-demo-steps" aria-label="Demo steps">
        {course.demo.steps.map((entry, index) => (
          <button
            type="button"
            key={entry.shotId}
            className="jr-demo-step"
            data-active={index === step || undefined}
            data-done={index < step || undefined}
            onClick={() => setStep(index)}
          >
            <span className="jr-demo-step-num">
              {index < step ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
            </span>
            <span>{entry.title}</span>
          </button>
        ))}
      </div>

      <div className="jr-stage-cta">
        <div>
          <p className="jr-cta-note">
            {complete
              ? "Demo completed. Try the simulation next."
              : last
                ? "You have seen the full demo. Now do it yourself."
                : "Step through the demo, then try the simulation."}
          </p>
        </div>
        {last ? (
          <Button type="button" onClick={advance}>
            Continue to the simulation
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              setStep((value) =>
                Math.min(course.demo.steps.length - 1, value + 1)
              )
            }
          >
            Next demo step
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      {element}
    </div>
  );
}

export function WrapStage({
  course,
  complete,
  nextCourse,
  onComplete,
}: {
  course: JourneyCourse;
  complete: boolean;
  nextCourse: JourneyCourse | undefined;
  onComplete: () => void;
}) {
  return (
    <div className="jr-wrap">
      <div className="jr-wrap-hero">
        <span className="jr-wrap-icon" aria-hidden="true">
          <Flag className="h-5 w-5" />
        </span>
        <div>
          <p className="jr-kicker">Wrap-up</p>
          <h3>What to keep from this course</h3>
        </div>
      </div>

      <div className="jr-wrap-grid">
        <section className="jr-wrap-block" aria-labelledby="jr-takeaways">
          <h4 id="jr-takeaways">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Takeaways
          </h4>
          <ul>
            {course.wrap.takeaways.map((item) => (
              <li key={item}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="jr-wrap-block" aria-labelledby="jr-checklist">
          <h4 id="jr-checklist">
            <Quote className="h-4 w-4" aria-hidden="true" />
            Before you move on
          </h4>
          <ul className="jr-checklist">
            {course.wrap.checklist.map((item) => (
              <li key={item}>
                <span className="jr-check-box" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="jr-success-check" aria-labelledby="jr-success-check">
        <span className="jr-success-icon" aria-hidden="true">
          <CheckCircle2 className="h-5 w-5" />
        </span>
        <div>
          <p className="jr-kicker">Success check</p>
          <p id="jr-success-check">{course.wrap.successCheck}</p>
        </div>
      </section>

      <div className="jr-wrap-next">
        <div className="jr-wrap-next-card">
          <span aria-hidden="true">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <p className="jr-kicker">Practice next</p>
            <p>{course.wrap.nextPractice}</p>
          </div>
        </div>
        <div className="jr-wrap-next-card">
          <span aria-hidden="true">
            <Lightbulb className="h-4 w-4" />
          </span>
          <div>
            <p className="jr-kicker">Re:Search next</p>
            <p>{course.wrap.researchNext}</p>
          </div>
        </div>
      </div>

      {course.wrap.boundary && (
        <p className="jr-boundary">
          <strong>Boundary:</strong> {course.wrap.boundary}
        </p>
      )}

      {complete ? (
        <div className="jr-wrap-complete" role="status">
          <span className="jr-wrap-complete-icon" aria-hidden="true">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <div>
            <h3>Course complete</h3>
            <p>
              You finished <strong>{course.title}</strong>.{" "}
              {nextCourse
                ? "The next course builds on this one."
                : "You have reached the end of the Research Journey."}
            </p>
          </div>
          <Link
            to={nextCourse ? `/journey/${nextCourse.id}` : "/journey"}
            className="ui-button ui-button-primary"
          >
            {nextCourse ? "Next course" : "Back to the curriculum"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="jr-stage-cta">
          <p className="jr-cta-note">
            Finish the course to record it in your local journey.
          </p>
          <Button type="button" onClick={onComplete}>
            <Flag className="h-4 w-4" aria-hidden="true" />
            Finish course
          </Button>
        </div>
      )}
    </div>
  );
}
