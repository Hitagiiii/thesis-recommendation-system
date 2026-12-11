import { useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  MousePointerClick,
  RotateCcw,
  X,
} from "lucide-react";

import type { JourneyCourse } from "../../data/journey";
import { Button } from "../../components/ui";

type Feedback = "idle" | "right" | "wrong";

export default function SimulationStage({
  course,
  complete,
  onSolved,
  onNext,
}: {
  course: JourneyCourse;
  complete: boolean;
  onSolved: () => void;
  onNext: () => void;
}) {
  const simulation = course.simulation;

  const [choice, setChoice] = useState<string | null>(null);
  const [multi, setMulti] = useState<string[]>([]);
  const [classify, setClassify] = useState<Record<string, string>>({});
  const [sequence, setSequence] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Feedback>("idle");
  const [message, setMessage] = useState<string | null>(null);

  function clearFeedback() {
    setFeedback("idle");
    setMessage(null);
  }

  function toggleMulti(id: string) {
    setMulti((previous) =>
      previous.includes(id)
        ? previous.filter((entry) => entry !== id)
        : [...previous, id]
    );
    clearFeedback();
  }

  function setCategory(itemId: string, category: string) {
    setClassify((previous) => ({ ...previous, [itemId]: category }));
    clearFeedback();
  }

  function toggleSequence(id: string) {
    setSequence((previous) =>
      previous.includes(id)
        ? previous.filter((entry) => entry !== id)
        : [...previous, id]
    );
    clearFeedback();
  }

  function ready(): boolean {
    if (simulation.kind === "choice") return choice !== null;
    if (simulation.kind === "multi") return multi.length > 0;
    if (simulation.kind === "classify") {
      return simulation.items.every((item) => Boolean(classify[item.id]));
    }
    return sequence.length === simulation.steps.length;
  }

  function isCorrect(): boolean {
    if (simulation.kind === "choice") return choice === simulation.correct;
    if (simulation.kind === "multi") {
      return (
        multi.length === simulation.correct.length &&
        simulation.correct.every((id) => multi.includes(id))
      );
    }
    if (simulation.kind === "classify") {
      return simulation.items.every(
        (item) => classify[item.id] === item.category
      );
    }
    return simulation.correctOrder.every(
      (id, index) => sequence[index] === id
    );
  }

  function check() {
    if (!ready()) {
      setMessage(
        simulation.kind === "sequence"
          ? "Place every step before checking the path."
          : "Answer every row before checking."
      );
      return;
    }

    const correct = isCorrect();
    setFeedback(correct ? "right" : "wrong");
    setMessage(null);

    if (correct) onSolved();
  }

  function resetAnswers() {
    setChoice(null);
    setMulti([]);
    setClassify({});
    setSequence([]);
    setFeedback("idle");
    setMessage(null);
  }

  function sequenceMismatch(): number | null {
    if (feedback !== "wrong" || simulation.kind !== "sequence") return null;
    const index = sequence.findIndex(
      (id, position) => id !== simulation.correctOrder[position]
    );
    return index === -1 ? sequence.length : index;
  }

  const mismatch = simulation.kind === "sequence" ? sequenceMismatch() : null;

  return (
    <div className="jr-sim">
      <div className="jr-sim-head">
        <span className="jr-sim-icon" aria-hidden="true">
          <MousePointerClick className="h-4 w-4" />
        </span>
        <div>
          <p className="jr-kicker">Simulation · safe sandbox</p>
          <h3>{simulation.title}</h3>
        </div>
        {complete && (
          <span className="jr-sim-done">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Solved earlier
          </span>
        )}
      </div>

      <div className="jr-sim-scenario">
        <p className="jr-kicker">Scenario</p>
        <p>{simulation.scenario}</p>
      </div>

      <p className="jr-sim-prompt">{simulation.prompt}</p>

      {simulation.kind === "choice" && (
        <fieldset className="jr-sim-options">
          <legend className="sr-only">Choose one answer</legend>
          {simulation.options.map((option) => {
            const selected = choice === option.id;
            const state =
              feedback === "right" && selected
                ? "right"
                : feedback === "wrong" && selected
                  ? "wrong"
                  : undefined;

            return (
              <label
                className="jr-sim-option"
                data-state={state}
                key={option.id}
              >
                <input
                  type="radio"
                  name={`sim-${course.id}`}
                  value={option.id}
                  checked={selected}
                  onChange={() => {
                    setChoice(option.id);
                    clearFeedback();
                  }}
                />
                <span className="jr-sim-mark" aria-hidden="true" />
                <span>
                  <strong>{option.text}</strong>
                  {option.detail && <em>{option.detail}</em>}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      {simulation.kind === "multi" && (
        <fieldset className="jr-sim-options">
          <legend className="sr-only">Choose every correct answer</legend>
          {simulation.options.map((option) => {
            const selected = multi.includes(option.id);
            const state =
              feedback === "right" && selected
                ? "right"
                : feedback === "wrong" && selected
                  ? "wrong"
                  : undefined;

            return (
              <label
                className="jr-sim-option"
                data-state={state}
                key={option.id}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => toggleMulti(option.id)}
                />
                <span className="jr-sim-mark jr-sim-mark-box" aria-hidden="true" />
                <span>
                  <strong>{option.text}</strong>
                  {option.detail && <em>{option.detail}</em>}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      {simulation.kind === "classify" && (
        <div className="jr-classify">
          {simulation.items.map((item, index) => {
            const value = classify[item.id] ?? "";
            const state =
              feedback === "right"
                ? "right"
                : feedback === "wrong" && value !== item.category
                  ? "wrong"
                  : undefined;

            return (
              <div
                className="jr-classify-row"
                data-state={state}
                key={item.id}
              >
                <span className="jr-classify-num">{index + 1}</span>
                <span className="jr-classify-text">{item.text}</span>
                <label className="jr-classify-select">
                  <span className="sr-only">
                    Category for {item.text}
                  </span>
                  <select
                    value={value}
                    onChange={(event) =>
                      setCategory(item.id, event.target.value)
                    }
                  >
                    <option value="">Choose…</option>
                    {simulation.categories.map((category) => (
                      <option value={category.id} key={category.id}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </label>
                {feedback === "right" && (
                  <Check className="jr-classify-check h-4 w-4" aria-hidden="true" />
                )}
              </div>
            );
          })}
        </div>
      )}

      {simulation.kind === "sequence" && (
        <div className="jr-sequence">
          <div className="jr-sequence-path">
            <p className="jr-kicker">Your path</p>
            {sequence.length === 0 ? (
              <p className="jr-sequence-empty">
                Click a step below to place it here.
              </p>
            ) : (
              <ol>
                {sequence.map((id, index) => {
                  const step = simulation.steps.find((entry) => entry.id === id);
                  if (!step) return null;

                  return (
                    <li
                      key={id}
                      data-state={
                        feedback === "right"
                          ? "right"
                          : mismatch !== null && index >= mismatch
                            ? "wrong"
                            : undefined
                      }
                    >
                      <span className="jr-sequence-num">{index + 1}</span>
                      <span>{step.text}</span>
                      <button
                        type="button"
                        className="jr-sequence-remove"
                        onClick={() => toggleSequence(id)}
                        aria-label={`Remove step: ${step.text}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="jr-sequence-bank">
            <p className="jr-kicker">Steps</p>
            {simulation.steps
              .filter((step) => !sequence.includes(step.id))
              .map((step) => (
                <button
                  type="button"
                  key={step.id}
                  className="jr-sequence-step"
                  onClick={() => toggleSequence(step.id)}
                >
                  <span>{step.text}</span>
                  {step.detail && <em>{step.detail}</em>}
                </button>
              ))}
            {sequence.length === simulation.steps.length && (
              <p className="jr-sequence-empty">
                All seven steps are placed. Check the path.
              </p>
            )}
          </div>
        </div>
      )}

      {message && <p className="jr-sim-message">{message}</p>}

      {feedback === "right" && (
        <div className="jr-sim-feedback is-right" role="status">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <div>
            <strong>Correct.</strong>
            <p>{simulation.explanation}</p>
          </div>
        </div>
      )}

      {feedback === "wrong" && (
        <div className="jr-sim-feedback is-wrong" role="status">
          <X className="h-4 w-4" aria-hidden="true" />
          <div>
            <strong>Not quite.</strong>
            <p>
              {mismatch !== null
                ? `The first mismatch is at position ${mismatch + 1}. `
                : ""}
              {simulation.hint ??
                "Use the scenario and the steps to decide. You can reveal the explanation without losing the attempt."}
            </p>
            <details className="jr-sim-explain">
              <summary>See the explanation</summary>
              <p>{simulation.explanation}</p>
            </details>
          </div>
        </div>
      )}

      <div className="jr-sim-foot">
        <Button
          type="button"
          variant="secondary"
          onClick={resetAnswers}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Clear answers
        </Button>

        <div className="jr-sim-foot-right">
          {feedback !== "right" && (
            <Button type="button" onClick={check}>
              Check answer
            </Button>
          )}
          {(feedback === "right" || complete) && (
            <Button type="button" onClick={onNext}>
              Continue to the quiz
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
