/**
 * EVAL METER — the shared progress bar for the evaluation tools.
 *
 * The Arena, Tournament and Sweep used to show progress with the retro
 * pixel-cell meter. The modern evaluation surfaces use this quieter
 * meter so the numbers and the run state read first.
 */

export default function EvalMeter({
  value,
  label,
  detail,
}: {
  /** 0..1, or null for an indeterminate job. */
  value: number | null;
  label: string;
  detail?: string;
}) {
  const pct =
    value === null
      ? null
      : Math.round(Math.max(0, Math.min(1, value)) * 100);

  return (
    <div aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-ink">{label}</span>
        <span className="font-mono text-[11px] font-semibold text-muted">
          {pct === null ? "working…" : `${pct}%`}
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
        aria-label={label}
        className="mt-1.5 h-2 overflow-hidden rounded-full border border-[rgb(var(--gray-200))] bg-[rgb(var(--gray-100))]"
      >
        {pct === null ? (
          <span className="block h-full w-full animate-pulse bg-accent/35" />
        ) : (
          <span
            className="block h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        )}
      </div>

      {detail && (
        <p className="mt-1 text-[11px] leading-4 text-muted">{detail}</p>
      )}
    </div>
  );
}
