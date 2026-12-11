/**
 * QUESTIONNAIRE — a temporary tab for the Chapter III evaluation.
 *
 * Two instruments share one 10-point form:
 *   - Student end-users answer the TAM questionnaire.
 *   - IT experts answer the ISO/IEC 25010 checklist.
 *
 * Responses are held in this browser (localStorage) and exported as
 * CSV; this page deliberately adds no backend surface. The live rail
 * shows the respondent's own mean, while the Results view applies the
 * paper's mean + SD + Table 5 interpretation to everything
 * collected so far.
 */

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  GraduationCap,
  Info,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

import "./questionnaire.css";

import {
  INTERPRETATION_BANDS,
  QUESTIONNAIRE_INSTRUMENTS,
  instrumentById,
  totalItems,
  type InstrumentId,
  type InterpretationBand,
  type QuestionnaireInstrument,
} from "../../data/questionnaire.ts";
import {
  aggregateItem,
  aggregateOverall,
  aggregateSection,
  completion,
  interpretMean,
  isComplete,
  overallMean,
  ratingHistogram,
  responsesToCsv,
  sectionMean,
  sectionValues,
  type ResponseRecord,
} from "../../utils/questionnaire.ts";
import ProfileRadar from "../../components/questionnaire/ProfileRadar";
import {
  Button,
  EmptyState,
  PageHeader,
  PageShell,
  TextInput,
} from "../../components/ui";

const DRAFT_KEY = "paperrec_questionnaire_drafts_v1";
const RESPONSES_KEY = "paperrec_questionnaire_responses_v1";

/* --------------------------------------------------------------
   Persistence
   -------------------------------------------------------------- */

interface Draft {
  ratings: Record<string, number>;
  participantCode: string;
  comments: string;
  consent: boolean;
}

type Drafts = Record<InstrumentId, Draft>;

function newDraft(): Draft {
  return { ratings: {}, participantCode: "", comments: "", consent: false };
}

function emptyDrafts(): Drafts {
  return { tam: newDraft(), iso: newDraft() };
}

function sanitizeRatings(
  instrument: QuestionnaireInstrument,
  raw: unknown
): Record<string, number> {
  const ratings: Record<string, number> = {};

  if (!raw || typeof raw !== "object") return ratings;

  const validIds = new Set(
    instrument.sections.flatMap((section) => section.items.map((item) => item.id))
  );

  Object.entries(raw as Record<string, unknown>).forEach(([itemId, value]) => {
    if (
      validIds.has(itemId) &&
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= 10
    ) {
      ratings[itemId] = value;
    }
  });

  return ratings;
}

function readDrafts(): Drafts {
  const drafts = emptyDrafts();

  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return drafts;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return drafts;
    }

    (["tam", "iso"] as const).forEach((instrumentId) => {
      const candidate = (parsed as Record<string, unknown>)[instrumentId];

      if (!candidate || typeof candidate !== "object") return;

      const value = candidate as Record<string, unknown>;
      const instrument = instrumentById(instrumentId);

      drafts[instrumentId] = {
        ratings: sanitizeRatings(instrument, value.ratings),
        participantCode:
          typeof value.participantCode === "string"
            ? value.participantCode.slice(0, 32)
            : "",
        comments:
          typeof value.comments === "string" ? value.comments.slice(0, 2000) : "",
        consent: value.consent === true,
      };
    });
  } catch {
    // A corrupt draft is not worth blocking the form for.
  }

  return drafts;
}

function readResponses(): ResponseRecord[] {
  try {
    const raw = window.localStorage.getItem(RESPONSES_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.flatMap((entry): ResponseRecord[] => {
      if (!entry || typeof entry !== "object") return [];

      const record = entry as Record<string, unknown>;
      const instrumentId = record.instrument;

      if (instrumentId !== "tam" && instrumentId !== "iso") return [];
      if (typeof record.id !== "string" || typeof record.submittedAt !== "string") {
        return [];
      }

      const instrument = instrumentById(instrumentId);

      return [
        {
          id: record.id,
          submittedAt: record.submittedAt,
          instrument: instrumentId,
          participantCode:
            typeof record.participantCode === "string" &&
            record.participantCode.trim()
              ? record.participantCode.slice(0, 32)
              : "Anonymous",
          ratings: sanitizeRatings(instrument, record.ratings),
          comments:
            typeof record.comments === "string"
              ? record.comments.slice(0, 2000)
              : "",
        },
      ];
    });
  } catch {
    return [];
  }
}

function makeResponseId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `R-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  }

  return `R-${Date.now().toString(36).toUpperCase()}${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;
}

/* --------------------------------------------------------------
   Display helpers
   -------------------------------------------------------------- */

function fmt(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

function formatTimestamp(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function scrollToTop() {
  document
    .getElementById("main-content")
    ?.scrollTo({ top: 0, behavior: "smooth" });
}

function downloadCsv(responses: ResponseRecord[]) {
  if (responses.length === 0) return;

  // The BOM keeps Excel happy with the en dash / accented text.
  const csv = `\uFEFF${responsesToCsv(responses)}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `research-questionnaire-responses-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* --------------------------------------------------------------
   Small presentational pieces
   -------------------------------------------------------------- */

function ProgressRing({
  answered,
  total,
}: {
  answered: number;
  total: number;
}) {
  const fraction = total === 0 ? 0 : answered / total;
  const circumference = 2 * Math.PI * 34;

  return (
    <svg viewBox="0 0 80 80" className="q-ring" aria-hidden="true">
      <circle cx="40" cy="40" r="34" className="q-ring-track" />
      <circle
        cx="40"
        cy="40"
        r="34"
        className="q-ring-fill"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - fraction)}
        transform="rotate(-90 40 40)"
      />
      <text x="40" y="40" className="q-ring-text" textAnchor="middle" dominantBaseline="central">
        {Math.round(fraction * 100)}%
      </text>
    </svg>
  );
}

function InterpretationChip({ band }: { band: InterpretationBand | null }) {
  if (!band) {
    return <span className="q-chip q-chip-empty">Insufficient data</span>;
  }

  return <span className={`q-chip q-chip-${band.id}`}>{band.label}</span>;
}

function RatingScale({
  itemId,
  labelId,
  value,
  lowLabel,
  highLabel,
  onChange,
}: {
  itemId: string;
  labelId: string;
  value: number | undefined;
  lowLabel: string;
  highLabel: string;
  onChange: (rating: number) => void;
}) {
  return (
    <fieldset className="q-scale" aria-labelledby={labelId}>
      <legend className="sr-only">
        Rating from 1 ({lowLabel}) to 10 ({highLabel})
      </legend>

      <div className="q-scale-grid">
        {Array.from({ length: 10 }, (_, index) => index + 1).map((rating) => (
          <label className="q-scale-opt" key={rating}>
            <input
              type="radio"
              name={`q-${itemId}`}
              value={rating}
              checked={value === rating}
              onChange={() => onChange(rating)}
            />
            <span className="q-scale-face" aria-hidden="true">
              {rating}
            </span>
            <span className="sr-only">{rating} out of 10</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ScaleKey({
  lowLabel,
  highLabel,
}: {
  lowLabel: string;
  highLabel: string;
}) {
  return (
    <div className="q-scale-key" aria-hidden="true">
      <span>1 · {lowLabel}</span>
      <ArrowRight className="h-3 w-3" />
      <span>10 · {highLabel}</span>
    </div>
  );
}

function BandLegend() {
  return (
    <div className="q-bands" aria-label="Verbal interpretation scale, Table 5">
      {INTERPRETATION_BANDS.map((band) => (
        <span className="q-band" key={band.id}>
          <i className={`q-band-dot q-tone-${band.id}`} aria-hidden="true" />
          <span>{band.label}</span>
          <em>
            {band.min.toFixed(2)}–{band.max.toFixed(2)}
          </em>
        </span>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------
   Page
   -------------------------------------------------------------- */

export default function Questionnaire() {
  const [view, setView] = useState<"respond" | "results">("respond");
  const [instrumentId, setInstrumentId] = useState<InstrumentId>("tam");
  const [resultInstrumentId, setResultInstrumentId] =
    useState<InstrumentId>("tam");
  const [drafts, setDrafts] = useState<Drafts>(readDrafts);
  const [responses, setResponses] = useState<ResponseRecord[]>(readResponses);
  const [lastSubmitted, setLastSubmitted] = useState<ResponseRecord | null>(null);

  const instrument = instrumentById(instrumentId);
  const draft = drafts[instrumentId];

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
    } catch {
      // Private-mode storage can fail; the form still works in memory.
    }
  }, [drafts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RESPONSES_KEY, JSON.stringify(responses));
    } catch {
      // Same as above.
    }
  }, [responses]);

  /* ---------- live response state ---------- */

  const progress = completion(draft.ratings, instrument);
  const remaining = progress.total - progress.answered;
  const hasDraftContent =
    progress.answered > 0 ||
    draft.participantCode.trim() !== "" ||
    draft.comments.trim() !== "" ||
    draft.consent;
  const liveOverall = overallMean(draft.ratings, instrument);
  const liveBand = interpretMean(liveOverall);

  const liveSections = instrument.sections.map((section) => ({
    section,
    mean: sectionMean(draft.ratings, section),
    answered: sectionValues(draft.ratings, section).length,
  }));

  const radarAxes = liveSections.map(({ section, mean }) => ({
    label: section.short,
    value: mean,
  }));

  /* ---------- results state ---------- */

  const resultInstrument = instrumentById(resultInstrumentId);
  const resultRecords = useMemo(
    () => responses.filter((record) => record.instrument === resultInstrumentId),
    [responses, resultInstrumentId]
  );

  const resultOverall = useMemo(
    () => aggregateOverall(resultRecords, resultInstrument),
    [resultRecords, resultInstrument]
  );

  const resultSections = useMemo(
    () =>
      resultInstrument.sections.map((section) => ({
        section,
        summary: aggregateSection(resultRecords, section),
      })),
    [resultInstrument, resultRecords]
  );

  const resultItems = useMemo(
    () =>
      resultInstrument.sections.flatMap((section) =>
        section.items.map((item, index) => ({
          section,
          item,
          code: `${section.code}${index + 1}`,
          summary: aggregateItem(resultRecords, item),
        }))
      ),
    [resultInstrument, resultRecords]
  );

  const histogram = useMemo(
    () => ratingHistogram(resultRecords, resultInstrument),
    [resultRecords, resultInstrument]
  );

  const sortedRecords = useMemo(
    () =>
      [...resultRecords].sort((a, b) =>
        b.submittedAt.localeCompare(a.submittedAt)
      ),
    [resultRecords]
  );

  const resultBand = interpretMean(resultOverall.mean);
  const histogramPeak = Math.max(1, ...histogram);
  const resultCounts = useMemo(
    () => ({
      tam: responses.filter((record) => record.instrument === "tam").length,
      iso: responses.filter((record) => record.instrument === "iso").length,
    }),
    [responses]
  );

  /* ---------- draft actions ---------- */

  function patchDraft(patch: Partial<Draft>) {
    setDrafts((previous) => ({
      ...previous,
      [instrumentId]: { ...previous[instrumentId], ...patch },
    }));
    setLastSubmitted(null);
  }

  function setRating(itemId: string, rating: number) {
    setDrafts((previous) => {
      const current = previous[instrumentId];

      return {
        ...previous,
        [instrumentId]: {
          ...current,
          ratings: { ...current.ratings, [itemId]: rating },
        },
      };
    });
    setLastSubmitted(null);
  }

  function switchInstrument(next: InstrumentId) {
    setInstrumentId(next);
    setLastSubmitted(null);
  }

  function resetCurrent() {
    if (
      hasDraftContent &&
      !window.confirm(
        "Clear every answer, the participant code, and the comments for this instrument?"
      )
    ) {
      return;
    }

    patchDraft(newDraft());
  }

  function submitResponse() {
    if (!isComplete(draft.ratings, instrument) || !draft.consent) return;

    const record: ResponseRecord = {
      id: makeResponseId(),
      submittedAt: new Date().toISOString(),
      instrument: instrumentId,
      participantCode: draft.participantCode.trim() || "Anonymous",
      ratings: { ...draft.ratings },
      comments: draft.comments.trim(),
    };

    setResponses((previous) => [...previous, record]);
    setDrafts((previous) => ({
      ...previous,
      [instrumentId]: newDraft(),
    }));
    setResultInstrumentId(instrumentId);
    setLastSubmitted(record);
    scrollToTop();
  }

  function removeResponse(id: string) {
    if (!window.confirm(`Remove response ${id}? This cannot be undone.`)) {
      return;
    }

    setResponses((previous) => previous.filter((record) => record.id !== id));

    if (lastSubmitted?.id === id) {
      setLastSubmitted(null);
    }
  }

  function clearResponses() {
    if (
      !window.confirm(
        `Delete all ${responses.length} saved responses from this browser? Export the CSV first; this cannot be undone.`
      )
    ) {
      return;
    }

    setResponses([]);
    setLastSubmitted(null);
  }

  function openRespond() {
    setView("respond");
    scrollToTop();
  }

  function openResults() {
    setView("results");
    if (view !== "results") setResultInstrumentId(instrumentId);
    scrollToTop();
  }

  function jumpToSection(sectionId: string) {
    document
      .getElementById(`q-section-${sectionId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const submittedInstrument = lastSubmitted
    ? instrumentById(lastSubmitted.instrument)
    : null;

  /* ------------------------------------------------------------ */

  return (
    <PageShell className="q-page">
      <PageHeader
        eyebrow="Chapter III · Research instrument"
        title="Re:Search evaluation questionnaire"
        description="Rate the prototype on the study's 10-point scale. Student end-users answer the TAM questionnaire; IT experts answer the ISO/IEC 25010 checklist. Responses stay in this browser and export as CSV."
        icon={<ClipboardList className="h-3.5 w-3.5" />}
      />

      <div className="q-toolbar">
        <div className="q-view-switch" role="group" aria-label="Questionnaire views">
          <button
            type="button"
            className="q-view-btn"
            aria-pressed={view === "respond"}
            onClick={() => openRespond()}
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            Questionnaire
          </button>
          <button
            type="button"
            className="q-view-btn"
            aria-pressed={view === "results"}
            onClick={() => openResults()}
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            Results
            <span className="q-tab-count">{responses.length}</span>
          </button>
        </div>

        <span className="q-temp-chip">
          Temporary tab · browser-local
        </span>
      </div>

      <div className="q-panel-stack" hidden={view !== "respond"}>
        {lastSubmitted && submittedInstrument && (
          <div className="q-success" role="status">
            <span className="q-success-icon" aria-hidden="true">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div className="q-success-body">
              <p>
                <strong>Response {lastSubmitted.id} saved.</strong> Hand the
                device to the next participant when ready.
              </p>
              <p>
                {submittedInstrument.name} · {lastSubmitted.participantCode} ·{" "}
                {formatTimestamp(lastSubmitted.submittedAt)}
              </p>
            </div>
            <div className="q-success-actions">
              <Button variant="secondary" onClick={openResults}>
                View results
              </Button>
              <button
                type="button"
                className="q-icon-btn"
                onClick={() => setLastSubmitted(null)}
                aria-label="Dismiss saved-response notice"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <fieldset className="q-instruments">
          <legend className="sr-only">Choose the evaluation instrument</legend>

          <div className="q-instrument-grid">
            {QUESTIONNAIRE_INSTRUMENTS.map((option) => {
              const optionDraft = drafts[option.id];
              const optionProgress = completion(optionDraft.ratings, option);
              const isSelected = option.id === instrumentId;

              return (
                <label className="q-instrument" key={option.id}>
                  <input
                    type="radio"
                    name="q-instrument"
                    value={option.id}
                    checked={isSelected}
                    aria-label={`${option.name} for ${option.respondent.toLowerCase()}`}
                    onChange={() => switchInstrument(option.id)}
                  />
                  <div className="q-instrument-card">
                    <span className="q-instrument-icon" aria-hidden="true">
                      {option.id === "tam" ? (
                        <GraduationCap className="h-5 w-5" />
                      ) : (
                        <ShieldCheck className="h-5 w-5" />
                      )}
                    </span>

                    <div className="q-instrument-copy">
                      <p className="q-instrument-kicker">{option.respondent}</p>
                      <p className="q-instrument-name">
                        {option.id === "tam"
                          ? "TAM questionnaire"
                          : "ISO/IEC 25010 checklist"}
                      </p>
                      <p className="q-instrument-purpose">{option.purpose}</p>
                    </div>

                    <div className="q-instrument-meta">
                      <span>{option.sections.length} sections</span>
                      <span>{totalItems(option)} statements</span>
                      {optionProgress.answered > 0 && (
                        <span className="q-instrument-count">
                          {optionProgress.answered} answered
                        </span>
                      )}
                    </div>

                    {isSelected && (
                      <span className="q-instrument-check" aria-hidden="true">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="q-progress">
          <div className="q-progress-copy">
            <span>Progress</span>
            <strong>
              {progress.answered} of {progress.total} statements
            </strong>
          </div>
          <div
            className="q-progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.answered}
            aria-label="Questionnaire progress"
          >
            <span
              className="q-progress-fill"
              style={{
                width: `${
                  progress.total === 0
                    ? 0
                    : (progress.answered / progress.total) * 100
                }%`,
              }}
            />
          </div>
          <span className="q-progress-side">
            {remaining === 0 ? "Complete" : `${remaining} left`}
          </span>
        </div>

        <section className="q-brief" aria-labelledby="q-brief-title">
          <span className="q-brief-icon" aria-hidden="true">
            <Info className="h-4 w-4" />
          </span>
          <div className="q-brief-copy">
            <h2 id="q-brief-title">Before you rate</h2>
            <p>
              Explore Re:Search first — the Repository, the Upload flow, a
              recommendation search, and the Arena. Then answer every statement
              from your own experience with the prototype.
            </p>
            <p className="q-brief-scale">
              <strong>Scale.</strong> 1 = {instrument.lowLabel}, 10 ={" "}
              {instrument.highLabel}. There is no correct answer; the midpoint
              is neutral.
            </p>
            <p>
              Participation is voluntary and you may stop at any time. Responses
              are anonymous and reported in aggregate. This temporary form saves
              only in this browser until the researchers export it.
            </p>

            <details className="q-basis">
              <summary>Basis in the paper</summary>
              <div className="q-basis-body">
                <p>
                  The TAM component follows Davis (1989) and the four constructs
                  in Chapter III: perceived usefulness, perceived ease of use,
                  attitude toward using, and behavioral intention. The expert
                  component follows ISO/IEC 25010:2023 and its nine product
                  quality characteristics. Item statements operationalize the
                  chapter's definitions for this prototype.
                </p>
                <p>
                  Both instruments use the study's 10-point scale and Table 5
                  verbal interpretation. Means are reported with a standard
                  deviation, as specified in the data analysis plan.
                </p>
                <BandLegend />
              </div>
            </details>
          </div>
        </section>

        <nav className="q-jump" aria-label="Jump to a questionnaire section">
          {instrument.sections.map((section, index) => {
            const answered = sectionValues(draft.ratings, section).length;
            const complete = answered === section.items.length;

            return (
              <button
                type="button"
                key={section.id}
                className="q-jump-btn"
                data-complete={complete || undefined}
                onClick={() => jumpToSection(section.id)}
              >
                <span className="q-jump-code">{section.code}</span>
                <span>{section.short}</span>
                <span className="q-jump-count">
                  {answered}/{section.items.length}
                </span>
                <span className="sr-only">
                  , section {index + 1} of {instrument.sections.length}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="q-layout">
          <div className="q-main">
            {instrument.sections.map((section, sectionIndex) => {
              const answered = sectionValues(draft.ratings, section).length;
              const complete = answered === section.items.length;

              return (
                <section
                  key={section.id}
                  id={`q-section-${section.id}`}
                  className="q-section"
                  data-complete={complete || undefined}
                >
                  <header className="q-section-head">
                    <span className="q-section-code" aria-hidden="true">
                      {section.code}
                    </span>

                    <div className="q-section-title">
                      <p className="q-section-kicker">
                        Section {sectionIndex + 1} of{" "}
                        {instrument.sections.length}
                      </p>
                      <h2>{section.label}</h2>
                      <p className="q-section-def">{section.definition}</p>
                    </div>

                    <div className="q-section-meta">
                      <span className="q-section-count">
                        {answered}/{section.items.length}
                      </span>
                      <ScaleKey
                        lowLabel={instrument.lowLabel}
                        highLabel={instrument.highLabel}
                      />
                    </div>
                  </header>

                  <div className="q-items">
                    {section.items.map((item, itemIndex) => {
                      const code = `${section.code}${itemIndex + 1}`;
                      const labelId = `q-label-${item.id}`;
                      const value = draft.ratings[item.id];

                      return (
                        <div
                          className="q-item"
                          data-answered={value ? "true" : "false"}
                          key={item.id}
                        >
                          <div className="q-item-head">
                            <span className="q-item-code">{code}</span>
                            <p className="q-item-text" id={labelId}>
                              {item.text}
                            </p>
                            {value && (
                              <span
                                className="q-item-check"
                                aria-label={`Answered ${value} out of 10`}
                              >
                                <Check className="h-3 w-3" aria-hidden="true" />
                              </span>
                            )}
                          </div>

                          <RatingScale
                            itemId={item.id}
                            labelId={labelId}
                            value={value}
                            lowLabel={instrument.lowLabel}
                            highLabel={instrument.highLabel}
                            onChange={(rating) => setRating(item.id, rating)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            <section className="q-comments" aria-labelledby="q-comments-title">
              <div className="q-comments-head">
                <div>
                  <h2 id="q-comments-title">Comments and suggestions</h2>
                  <p>
                    Optional. Note anything that would improve Re:Search, or
                    explain a rating the scale cannot capture.
                  </p>
                </div>
                <span className="q-optional">Optional</span>
              </div>

              <label className="sr-only" htmlFor="q-comments">
                Comments and suggestions
              </label>
              <textarea
                id="q-comments"
                className="q-textarea"
                rows={5}
                maxLength={2000}
                value={draft.comments}
                onChange={(event) =>
                  patchDraft({ comments: event.target.value })
                }
                placeholder="What worked, what got in the way, what should change?"
              />
              <div className="q-comment-foot">
                <span>Stored with this response only.</span>
                <span>{draft.comments.length}/2000</span>
              </div>
            </section>

            <section className="q-submit" aria-labelledby="q-submit-title">
              <div className="q-submit-head">
                <div>
                  <h2 id="q-submit-title">Save this response</h2>
                  <p>
                    {remaining === 0
                      ? "All statements are answered."
                      : `${remaining} statement${
                          remaining === 1 ? "" : "s"
                        } still unanswered.`}
                  </p>
                </div>
                <span className="q-submit-instrument">
                  {instrument.shortName}
                </span>
              </div>

              <div className="q-field">
                <label className="q-field-label" htmlFor="q-participant">
                  Participant code <em>optional</em>
                </label>
                <TextInput
                  id="q-participant"
                  className="q-input"
                  value={draft.participantCode}
                  maxLength={32}
                  placeholder="e.g., S-01 or E-03"
                  aria-describedby="q-participant-hint"
                  onChange={(event) =>
                    patchDraft({ participantCode: event.target.value })
                  }
                />
                <span className="q-field-hint" id="q-participant-hint">
                  Used only to tell forms apart. Do not enter a name; a blank
                  field saves as “Anonymous”.
                </span>
              </div>

              <div className="q-consent">
                <input
                  id="q-consent"
                  type="checkbox"
                  checked={draft.consent}
                  onChange={(event) =>
                    patchDraft({ consent: event.target.checked })
                  }
                />
                <label htmlFor="q-consent">
                  I have read the information above and consent to participate.
                  I understand that participation is voluntary, that I may stop
                  at any time, and that my responses are anonymous.
                </label>
              </div>

              <div className="q-submit-actions">
                <p className="q-submit-hint">
                  {!draft.consent
                    ? "Tick the consent box to enable saving."
                    : remaining > 0
                    ? "Answer every statement to enable saving."
                    : "Ready to save. The response stays in this browser."}
                </p>

                <div className="q-submit-buttons">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={resetCurrent}
                    disabled={!hasDraftContent}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Clear
                  </Button>
                  <Button
                    type="button"
                    onClick={submitResponse}
                    disabled={remaining > 0 || !draft.consent}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Save response
                  </Button>
                </div>
              </div>
            </section>

            <p className="q-temp-note">
              Temporary instrument tab. Responses live in this browser
              (localStorage) and are exported from the Results view. The tab is
              switched by <code>SHOW_QUESTIONNAIRE_TAB</code> in{" "}
              <code>layouts/AppLayout.tsx</code>.
            </p>
          </div>

          <aside className="q-aside" aria-label="Live questionnaire summary">
            <div className="q-summary-card">
              <div className="q-summary-head">
                <div>
                  <p className="q-summary-kicker">Live summary</p>
                  <h2>{instrument.shortName}</h2>
                  <p className="q-summary-sub">
                    {progress.answered} of {progress.total} answered
                  </p>
                </div>
                <ProgressRing
                  answered={progress.answered}
                  total={progress.total}
                />
              </div>

              <div className="q-overall">
                <div className="q-overall-line">
                  <span className="q-overall-value">{fmt(liveOverall)}</span>
                  <span className="q-overall-unit">/ 10</span>
                </div>
                <InterpretationChip band={liveBand} />
                <p className="q-overall-note">
                  Mean of your answered statements, interpreted with Table 5.
                </p>
              </div>

              <ProfileRadar axes={radarAxes} />
              <p className="q-radar-note">
                The radar fills in once every section has at least one rating.
              </p>

              <div className="q-mini-list">
                {liveSections.map(({ section, mean, answered }) => (
                  <button
                    type="button"
                    className="q-mini-row"
                    key={section.id}
                    onClick={() => jumpToSection(section.id)}
                  >
                    <span className="q-mini-label">
                      {section.short}
                      <em>
                        {answered}/{section.items.length}
                      </em>
                    </span>
                    <span className="q-mini-track" aria-hidden="true">
                      <span
                        className="q-mini-fill"
                        style={{ width: `${((mean ?? 0) / 10) * 100}%` }}
                      />
                    </span>
                    <span className="q-mini-value">{fmt(mean)}</span>
                  </button>
                ))}
              </div>

              <p className="q-summary-foot">
                This is your live mean, not the study's aggregate. Aggregate
                means and SDs appear in Results after responses are saved.
              </p>
            </div>
          </aside>
        </div>
      </div>

      <div className="q-panel-stack" hidden={view !== "results"}>
        <div className="q-results-bar">
          <div
            className="q-filter"
            role="group"
            aria-label="Choose instrument results"
          >
            {QUESTIONNAIRE_INSTRUMENTS.map((option) => (
              <button
                type="button"
                key={option.id}
                className="q-filter-btn"
                aria-pressed={resultInstrumentId === option.id}
                onClick={() => setResultInstrumentId(option.id)}
              >
                {option.shortName}
                <span className="q-tab-count">{resultCounts[option.id]}</span>
              </button>
            ))}
          </div>

          <div className="q-results-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => downloadCsv(responses)}
              disabled={responses.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export all (CSV)
            </Button>
            <Button
              type="button"
              variant="quiet"
              onClick={clearResponses}
              disabled={responses.length === 0}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear
            </Button>
          </div>
        </div>

        {resultOverall.n === 0 ? (
          <EmptyState
            title="No responses collected yet"
            description={`Save a ${resultInstrument.shortName} response in the questionnaire and its mean results will appear here.`}
            action={
              <Button type="button" onClick={() => openRespond()}>
                Open the questionnaire
              </Button>
            }
          />
        ) : (
          <>
            <section className="q-results-summary" aria-labelledby="q-results-title">
              <div className="q-results-heading">
                <div>
                  <p className="q-panel-kicker">Results · {resultInstrument.respondent}s</p>
                  <h2 id="q-results-title">{resultInstrument.name}</h2>
                  <p>
                    {resultOverall.n} saved response
                    {resultOverall.n === 1 ? "" : "s"} for this instrument. The
                    mean averages each respondent's own section mean (every
                    item weighted equally); the SD is the sample standard
                    deviation across respondents.
                  </p>
                </div>
                <InterpretationChip band={resultBand} />
              </div>

              <div className="q-stats">
                <div className="q-stat">
                  <span className="q-stat-label">Responses</span>
                  <strong className="q-stat-value">{resultOverall.n}</strong>
                  <span className="q-stat-hint">{resultInstrument.respondent}s</span>
                </div>
                <div className="q-stat">
                  <span className="q-stat-label">Overall mean</span>
                  <strong className="q-stat-value">{fmt(resultOverall.mean)}</strong>
                  <span className="q-stat-hint">out of 10</span>
                </div>
                <div className="q-stat">
                  <span className="q-stat-label">Standard deviation</span>
                  <strong className="q-stat-value">{fmt(resultOverall.sd)}</strong>
                  <span className="q-stat-hint">
                    {resultOverall.sd === null
                      ? "needs two respondents"
                      : "sample SD (n − 1)"}
                  </span>
                </div>
                <div className="q-stat">
                  <span className="q-stat-label">Verbal interpretation</span>
                  <InterpretationChip band={resultBand} />
                  <span className="q-stat-hint">Table 5, Chapter III</span>
                </div>
              </div>
            </section>

            <section className="q-panel" aria-labelledby="q-bars-title">
              <div className="q-panel-head">
                <div>
                  <h2 id="q-bars-title">
                    Mean by {resultInstrument.id === "tam" ? "construct" : "characteristic"}
                  </h2>
                  <p>
                    Bar = mean (every item weighted equally). Whisker = ± 1
                    sample SD across respondents; no whisker when fewer than two
                    respondents answered the section.
                  </p>
                </div>
                <span className="q-panel-tag">Scale 1–10</span>
              </div>

              <div className="q-bars">
                {resultSections.map(({ section, summary }) => {
                  const band = interpretMean(summary.mean);
                  const mean = summary.mean;
                  const sd = summary.sd;
                  const low = mean === null ? 0 : Math.max(0, mean - (sd ?? 0));
                  const high =
                    mean === null ? 0 : Math.min(10, mean + (sd ?? 0));

                  return (
                    <div className="q-bar-row" key={section.id}>
                      <div className="q-bar-label">
                        <span className="q-bar-code">{section.code}</span>
                        <span>{section.short}</span>
                        <em>n={summary.n}</em>
                      </div>

                      <div className="q-bar-track" aria-hidden="true">
                        <span
                          className="q-bar-fill"
                          data-tone={band?.id ?? "empty"}
                          style={{ width: `${((mean ?? 0) / 10) * 100}%` }}
                        />
                        {sd !== null && mean !== null && (
                          <span
                            className="q-bar-whisker"
                            style={{
                              left: `${(low / 10) * 100}%`,
                              width: `${((high - low) / 10) * 100}%`,
                            }}
                          />
                        )}
                      </div>

                      <div className="q-bar-value">
                        <strong>{fmt(mean)}</strong>
                        <span>± {fmt(sd)}</span>
                      </div>

                      <div className="q-bar-chip">
                        <InterpretationChip band={band} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="q-panel-foot">
                <p>
                  {resultOverall.n} response
                  {resultOverall.n === 1 ? "" : "s"} · every item weighted
                  equally · means rounded to two decimals.
                </p>
                <details className="q-basis q-basis-inline">
                  <summary>Verbal interpretation scale</summary>
                  <BandLegend />
                </details>
              </div>
            </section>

            <div className="q-results-two">
              <section className="q-panel" aria-labelledby="q-hist-title">
                <div className="q-panel-head">
                  <div>
                    <h2 id="q-hist-title">Rating distribution</h2>
                    <p>
                      Every item rating in the {resultOverall.n} response
                      {resultOverall.n === 1 ? "" : "s"}.
                    </p>
                  </div>
                </div>

                <div
                  className="q-hist"
                  role="img"
                  aria-label={`Rating distribution: ${histogram
                    .map((count, index) => `${index + 1} = ${count}`)
                    .join(", ")}`}
                >
                  {histogram.map((count, index) => (
                    <div className="q-hist-col" key={index + 1}>
                      <span className="q-hist-count">{count}</span>
                      <span className="q-hist-track">
                        <span
                          className="q-hist-bar"
                          style={{
                            height: `${Math.max(
                              count === 0 ? 0 : 6,
                              (count / histogramPeak) * 100
                            )}%`,
                          }}
                        />
                      </span>
                      <span className="q-hist-label">{index + 1}</span>
                    </div>
                  ))}
                </div>
                <p className="q-panel-foot q-panel-foot-flat">
                  Bars are counts of item ratings at each scale point.
                </p>
              </section>

              <section className="q-panel" aria-labelledby="q-responses-title">
                <div className="q-panel-head">
                  <div>
                    <h2 id="q-responses-title">Saved responses</h2>
                    <p>
                      Stored only in this browser. Export before clearing browser
                      data.
                    </p>
                  </div>
                  <span className="q-panel-tag">{sortedRecords.length}</span>
                </div>

                <div className="q-table-wrap q-table-scroll">
                  <table className="q-table">
                    <thead>
                      <tr>
                        <th scope="col">Response</th>
                        <th scope="col">Submitted</th>
                        <th scope="col">Participant</th>
                        <th scope="col">M</th>
                        <th scope="col">
                          <span className="sr-only">Remove</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedRecords.map((record) => (
                        <tr key={record.id}>
                          <td>
                            <span className="q-code">{record.id}</span>
                          </td>
                          <td>{formatTimestamp(record.submittedAt)}</td>
                          <td>{record.participantCode}</td>
                          <td className="q-num">
                            {fmt(overallMean(record.ratings, resultInstrument))}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="q-icon-btn q-icon-danger"
                              onClick={() => removeResponse(record.id)}
                              aria-label={`Remove response ${record.id}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <details className="q-panel q-details">
              <summary>
                <span>Item-level results</span>
                <span className="q-details-count">
                  {resultItems.length} statements
                </span>
              </summary>

              <div className="q-table-wrap">
                <table className="q-table q-item-table">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Statement</th>
                      <th scope="col">n</th>
                      <th scope="col">M</th>
                      <th scope="col">SD</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultItems.map(({ item, code, summary }) => (
                      <tr key={item.id}>
                        <td>
                          <span className="q-code">{code}</span>
                        </td>
                        <td className="q-item-statement">{item.text}</td>
                        <td className="q-num">{summary.n}</td>
                        <td className="q-num">{fmt(summary.mean)}</td>
                        <td className="q-num">{fmt(summary.sd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <p className="q-results-note">
              Temporary tab. {responses.length} response
              {responses.length === 1 ? "" : "s"} stored in this browser across
              both instruments. CSV export includes every row (one per item) and
              the optional comments.
            </p>
          </>
        )}
      </div>
    </PageShell>
  );
}
