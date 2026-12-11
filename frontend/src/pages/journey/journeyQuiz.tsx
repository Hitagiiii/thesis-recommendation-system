import { useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  X,
} from "lucide-react";

import type { JourneyCourse } from "../../data/journey";
import { Button } from "../../components/ui";

export default function QuizStage({
  course,
  complete,
  bestScore,
  bestTotal,
  onResult,
  onNext,
}: {
  course: JourneyCourse;
  complete: boolean;
  bestScore: number | null;
  bestTotal: number | null;
  onResult: (score: number, total: number) => void;
  onNext: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [retaking, setRetaking] = useState(false);

  const total = course.quiz.length;
  const allAnswered = course.quiz.every((question) => answers[question.id]);
  const showSummary = complete && bestScore !== null && !submitted && !retaking;

  function submit() {
    if (!allAnswered) return;

    const nextScore = course.quiz.filter(
      (question) => answers[question.id] === question.correct
    ).length;

    setScore(nextScore);
    setSubmitted(true);
    onResult(nextScore, total);
  }

  function retake() {
    setAnswers({});
    setSubmitted(false);
    setScore(0);
    setRetaking(true);
  }

  function backToSummary() {
    setRetaking(false);
  }

  if (showSummary) {
    return (
      <div className="jr-quiz">
        <div className="jr-quiz-summary">
          <span className="jr-quiz-summary-icon" aria-hidden="true">
            <Award className="h-6 w-6" />
          </span>
          <div>
            <p className="jr-kicker">Short quiz</p>
            <h3>Already completed</h3>
            <p>
              Your best score is{" "}
              <strong>
                {bestScore}/{bestTotal ?? total}
              </strong>
              . Retake it if you want a fresh check, or move on to the wrap-up.
            </p>
          </div>
          <div className="jr-quiz-summary-actions">
            <Button type="button" variant="secondary" onClick={retake}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake quiz
            </Button>
            <Button type="button" onClick={onNext}>
              Continue to wrap-up
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="jr-quiz">
      <div className="jr-quiz-head">
        <span className="jr-quiz-icon" aria-hidden="true">
          <HelpCircle className="h-4 w-4" />
        </span>
        <div>
          <p className="jr-kicker">Short quiz · {total} questions</p>
          <h3>Check the idea before you move on</h3>
          <p>
            Every question has one best answer. The explanations appear after
            you submit; your best score is kept in this browser.
          </p>
        </div>
        <span className="jr-quiz-best">
          Best:{" "}
          <strong>
            {bestScore !== null ? `${bestScore}/${bestTotal ?? total}` : "—"}
          </strong>
        </span>
      </div>

      <div className="jr-quiz-list">
        {course.quiz.map((question, index) => {
          const chosen = answers[question.id];
          const correct = submitted && chosen === question.correct;
          const wrong = submitted && chosen !== question.correct;

          return (
            <fieldset
              className="jr-quiz-q"
              data-state={submitted ? (correct ? "right" : wrong ? "wrong" : undefined) : undefined}
              key={question.id}
            >
              <legend>
                <span className="jr-quiz-num">{index + 1}</span>
                {question.prompt}
              </legend>

              <div className="jr-quiz-options">
                {question.options.map((option) => {
                  const selected = chosen === option.id;
                  const isCorrectOption = option.id === question.correct;
                  const state = submitted
                    ? isCorrectOption
                      ? "right"
                      : selected
                        ? "wrong"
                        : undefined
                    : undefined;

                  return (
                    <label
                      className="jr-quiz-option"
                      data-state={state}
                      key={option.id}
                    >
                      <input
                        type="radio"
                        name={`quiz-${course.id}-${question.id}`}
                        value={option.id}
                        checked={selected}
                        disabled={submitted}
                        onChange={() => {
                          setAnswers((previous) => ({
                            ...previous,
                            [question.id]: option.id,
                          }));
                          setRetaking(true);
                        }}
                      />
                      <span className="jr-quiz-mark" aria-hidden="true" />
                      <span>{option.text}</span>
                      {submitted && isCorrectOption && (
                        <CheckCircle2
                          className="jr-quiz-answer-icon h-4 w-4"
                          aria-hidden="true"
                        />
                      )}
                      {submitted && selected && !isCorrectOption && (
                        <X
                          className="jr-quiz-answer-icon h-4 w-4"
                          aria-hidden="true"
                        />
                      )}
                    </label>
                  );
                })}
              </div>

              {submitted && (
                <p className="jr-quiz-explain">
                  <strong>{correct ? "Correct." : "Review."}</strong>{" "}
                  {question.explanation}
                </p>
              )}
            </fieldset>
          );
        })}
      </div>

      {submitted && (
        <div className="jr-quiz-score" role="status">
          <span className="jr-quiz-score-icon" aria-hidden="true">
            {score === total ? (
              <Award className="h-5 w-5" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )}
          </span>
          <div>
            <strong>
              You scored {score}/{total}
            </strong>
            <p>
              {score === total
                ? "Perfect. The idea is ready to use."
                : "Read the explanations, then retake the quiz or continue to the wrap-up. The best score is the one kept."}
            </p>
          </div>
        </div>
      )}

      <div className="jr-quiz-foot">
        <div>
          {complete && !submitted && (
            <button
              type="button"
              className="jr-quiz-back"
              onClick={backToSummary}
            >
              Back to summary
            </button>
          )}
          {!complete && bestScore !== null && (
            <span className="jr-quiz-foot-note">
              Best so far: {bestScore}/{bestTotal ?? total}
            </span>
          )}
        </div>

        <div className="jr-quiz-foot-actions">
          {!submitted && (
            <Button type="button" onClick={submit} disabled={!allAnswered}>
              Submit quiz
            </Button>
          )}
          {submitted && (
            <>
              <Button type="button" variant="secondary" onClick={retake}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Retake
              </Button>
              <Button type="button" onClick={onNext}>
                Continue to wrap-up
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
