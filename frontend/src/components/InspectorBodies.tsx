/**
 * INSPECTOR BODIES — the Info / Notes / PDF tab bodies of the
 * repository inspector, shared by the inline right pane and the
 * InspectorPopup so there is one implementation of each.
 *
 * The Info body follows the reference-manager convention: a compact
 * identity block, a labelled metadata grid, then the abstract, tags,
 * readiness checklist and actions.
 */

import { CheckCircle2, Circle, ExternalLink } from "lucide-react";

import { getPaperPdfUrl } from "../api";
import type { Paper } from "../api";
import FindPdfPanel from "./FindPdfPanel";
import { Button } from "./ui";

const SIGNAL_FIELDS = ["title", "abstract", "keywords", "publication_year"] as const;

function categoryOf(paper: Paper) {
  const parts = paper.subject_category?.split(":", 2).map((p) => p.trim());
  return { subject: parts?.[0] ?? "", category: parts?.[1] ?? "" };
}

export function hasStoredPdf(paper: Paper | null): boolean {
  return paper?.stored_path?.toLowerCase().endsWith(".pdf") ?? false;
}

const ACTION_BTN =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-[rgb(var(--gray-300))] bg-surface px-3 text-sm font-semibold text-ink transition-colors hover:bg-[rgb(var(--gray-50))]";

function addedDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value.slice(0, 10)
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

export function PaperDetailsBody({
  paper,
  isSelectingSeed,
  saved,
  onUseSeed,
  onSave,
  onView,
  onDelete,
}: {
  paper: Paper;
  isSelectingSeed: boolean;
  saved: boolean;
  onUseSeed: () => void;
  onSave: () => void;
  onView: () => void;
  onDelete: () => void;
}) {
  const { subject: s, category: c } = categoryOf(paper);
  const doiHref = paper.doi
    ? paper.doi.startsWith("http")
      ? paper.doi
      : `https://doi.org/${paper.doi.replace(/^doi:\s*/i, "")}`
    : null;

  return (
    <div className="flex min-h-full flex-col">
      {/* Identity */}
      <div className="border-b border-[rgb(var(--gray-200))] p-5">
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {s && (
            <span className="rounded bg-[rgb(var(--gray-100))] px-2 py-0.5 font-medium text-ink">
              {s}
            </span>
          )}
          {c && <span>{c}</span>}
          {s && <span aria-hidden="true">·</span>}
          <span>{paper.publication_year ?? "Year unknown"}</span>
          <span aria-hidden="true">·</span>
          <span>{paper.document_type ?? "Document"}</span>
        </div>

        <h2 className="text-[15px] font-semibold leading-6 text-ink">
          {paper.title || "Untitled paper"}
        </h2>
        <p className="mt-1.5 text-[13px] leading-5 text-muted">
          {paper.author ?? "Unknown author"}
          {paper.citation_count != null && (
            <> · {paper.citation_count.toLocaleString()} citations</>
          )}
        </p>
      </div>

      <div className="flex-1 space-y-5 p-5">
        {/* Metadata */}
        <dl className="meta-grid">
          <dt>Type</dt>
          <dd>{paper.document_type ?? "—"}</dd>

          <dt>Year</dt>
          <dd>{paper.publication_year ?? "—"}</dd>

          <dt>MSC2020</dt>
          <dd>{s ? `${s}${c ? ` · ${c}` : ""}` : "—"}</dd>

          <dt>Domain</dt>
          <dd>{paper.application_domain ?? "—"}</dd>

          <dt>DOI</dt>
          <dd>
            {paper.doi && doiHref ? (
              <a
                href={doiHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-accent underline-offset-2 hover:underline"
              >
                {paper.doi}
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              "—"
            )}
          </dd>

          <dt>Added</dt>
          <dd>{addedDate(paper.created_at)}</dd>

          <dt>File</dt>
          <dd className="break-all text-muted">
            {paper.stored_path || "No file attached"}
          </dd>
        </dl>

        {paper.abstract && (
          <section aria-labelledby="inspector-abstract">
            <h3
              id="inspector-abstract"
              className="mb-1.5 text-xs font-semibold text-muted"
            >
              Abstract
            </h3>
            <p className="whitespace-pre-wrap text-[13px] leading-5 text-ink">
              {paper.abstract}
            </p>
          </section>
        )}

        {paper.keywords && (
          <section aria-labelledby="inspector-keywords">
            <h3
              id="inspector-keywords"
              className="mb-1.5 text-xs font-semibold text-muted"
            >
              Keywords
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {paper.keywords
                .split(",")
                .map((keyword) => keyword.trim())
                .filter(Boolean)
                .slice(0, 8)
                .map((keyword) => (
                  <span
                    key={keyword}
                    className="rounded bg-[rgb(var(--gray-100))] px-2 py-0.5 text-[11px] font-medium text-ink"
                  >
                    {keyword}
                  </span>
                ))}
            </div>
          </section>
        )}

        <section
          aria-labelledby="inspector-readiness"
          className="rounded-md border border-[rgb(var(--gray-200))] bg-[rgb(var(--gray-50))] p-3"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3
              id="inspector-readiness"
              className="text-xs font-semibold text-ink"
            >
              Recommendation readiness
            </h3>
            <span
              className={`text-[11px] font-semibold ${
                paper.is_valid_for_recommendation
                  ? "text-[rgb(23_122_94)]"
                  : "text-muted"
              }`}
            >
              {paper.is_valid_for_recommendation ? "Ready" : "Incomplete"}
            </span>
          </div>

          <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {SIGNAL_FIELDS.map((field) => {
              const filled = paper[field] != null && paper[field] !== "";

              return (
                <li
                  key={field}
                  className="flex items-center gap-1.5 text-xs text-muted"
                >
                  {filled ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-[rgb(23_122_94)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="h-3.5 w-3.5 shrink-0 text-[rgb(var(--gray-400))]"
                      aria-hidden="true"
                    />
                  )}
                  <span className={filled ? "text-ink" : ""}>
                    {field === "publication_year"
                      ? "Year"
                      : field[0].toUpperCase() + field.slice(1)}
                  </span>
                  <span className="sr-only">
                    {filled ? "present" : "missing"}
                  </span>
                </li>
              );
            })}
          </ul>

          {!paper.is_valid_for_recommendation && (
            <p className="mt-2 text-xs leading-4 text-muted">
              Missing: {paper.missing_fields ?? "some fields"}.
            </p>
          )}
        </section>
      </div>

      {/* Actions */}
      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-[rgb(var(--gray-200))] bg-surface p-4">
        {isSelectingSeed ? (
          <Button
            variant="primary"
            type="button"
            disabled={!paper.is_valid_for_recommendation}
            onClick={onUseSeed}
          >
            Use as seed
          </Button>
        ) : (
          <>
            <Button variant="primary" type="button" onClick={onSave} disabled={saved}>
              {saved ? "Saved to library" : "Save to library"}
            </Button>
            <Button variant="secondary" type="button" onClick={onView}>
              Open PDF
            </Button>
            <button
              type="button"
              onClick={onDelete}
              className={ACTION_BTN}
              style={{ color: "rgb(160 30 45)" }}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function PaperNotesBody({
  paperId,
  value,
  onChange,
}: {
  paperId: number;
  value: string;
  onChange: (id: number, text: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col p-5">
      <label
        htmlFor="paper-notes"
        className="mb-2 text-xs font-semibold text-muted"
      >
        Notes on this paper
      </label>
      <textarea
        id="paper-notes"
        value={value}
        onChange={(e) => onChange(paperId, e.target.value)}
        placeholder="Write annotations, quotes, or reading notes here…"
        className="ui-input min-h-40 flex-1 resize-y text-[13px] leading-6"
      />
      <p className="mt-2 text-xs text-muted">Saved automatically in this browser.</p>
    </div>
  );
}

export function PaperPdfBody({
  paper,
  onPreview,
  onDeletePdf,
  onAttached,
}: {
  paper: Paper;
  /** null = the stored PDF. */
  onPreview: (url: string | null) => void;
  onDeletePdf: () => void;
  onAttached: (updated: Paper) => void;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      {hasStoredPdf(paper) ? (
        <>
          <button
            type="button"
            onClick={() => onPreview(null)}
            title="Preview in the pop-up viewer"
            className="block w-full overflow-hidden rounded-md border border-[rgb(var(--gray-200))] bg-[rgb(var(--gray-50))] transition-colors hover:border-[rgb(var(--gray-400))]"
          >
            <iframe
              src={getPaperPdfUrl(paper.id)}
              title={paper.title || "Paper PDF"}
              className="pointer-events-none h-72 w-full border-0"
            />
          </button>

          <p className="mt-3 break-all text-xs text-muted">
            <span className="font-semibold text-ink">File:</span> {paper.stored_path}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => onPreview(null)}>
              Preview in viewer
            </Button>
            <a
              href={getPaperPdfUrl(paper.id)}
              target="_blank"
              rel="noreferrer"
              className={ACTION_BTN}
            >
              Open full PDF
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button type="button" onClick={onDeletePdf} className={ACTION_BTN}>
              Delete PDF
            </button>
          </div>

          <p className="mt-3 text-xs leading-5 text-muted">
            Deleting the PDF keeps the bibliographic record. You can fetch a
            different open-access copy here afterward.
          </p>
        </>
      ) : (
        <>
          <p className="mb-3 text-xs leading-5 text-muted">
            No PDF attached to this paper yet. Search the open-access sources
            below, or delete and replace an existing copy.
          </p>
          <FindPdfPanel
            key={paper.id}
            paper={paper}
            onPreview={(url) => onPreview(url)}
            onAttached={onAttached}
          />
        </>
      )}
    </div>
  );
}
