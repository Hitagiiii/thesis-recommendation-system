import type { TournamentRunStatus } from "../api";
import { pipelineConfigs, pipelineName } from "../data/pipelineConfigs";
import EvalMeter from "./evaluation/EvalMeter";

/* ============================================================
   TOURNAMENT PROGRESS
   The live view of a tournament running on the server: a modern
   meter, counters, the provisional standings as bars that move as
   queries finish, and the paper being scored right now.

   The run does not depend on this page. It is safe to close the tab or
   let the laptop sleep; the run carries on (or stops where it was) and
   is picked up again here, from the next unscored query.
   ============================================================ */

const configById = new Map(pipelineConfigs.map((c) => [c.id, c]));
const name = (id: string) => {
  const config = configById.get(id);
  return config ? pipelineName(config) : id;
};

const METRIC: Record<string, string> = {
  ndcg: "nDCG",
  mrr: "MRR",
  recall: "Recall@20",
  hit: "Hit",
};

function clock(seconds: number | null | undefined): string {
  const total = Math.max(0, Math.round(seconds ?? 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function eta(seconds: number | null): string {
  if (seconds == null) return "…";
  if (seconds < 5) return "a moment";
  if (seconds < 90) return `${Math.round(seconds)} s`;
  return `${Math.round(seconds / 60)} min`;
}

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-[rgb(var(--gray-200))] bg-[rgb(var(--gray-50))] px-2.5 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
        {label}
      </p>
      <p className="mt-0.5 text-lg font-semibold leading-tight text-ink tabular-nums">
        {value}
      </p>
    </div>
  );
}

const SMALL_BTN =
  "rounded-md border border-[rgb(var(--gray-300))] bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink transition-colors hover:bg-[rgb(var(--gray-50))] disabled:cursor-not-allowed disabled:opacity-50";

export default function TournamentProgress({
  run,
  disconnected,
  busy,
  onStop,
  onResume,
  onDiscard,
}: {
  run: TournamentRunStatus;
  /** The last status poll failed (offline, or the laptop just woke). */
  disconnected: boolean;
  busy: boolean;
  onStop: () => void;
  onResume: () => void;
  onDiscard: () => void;
}) {
  const running = run.status === "running";
  const failed = run.status === "error";
  const pct = run.total > 0 ? run.done / run.total : 0;
  const metric = METRIC[run.primary_metric] ?? run.primary_metric;

  const standings = Object.entries(run.partial_means).sort(
    (a, b) => b[1] - a[1],
  );
  const top = Math.max(0.0001, ...standings.map(([, value]) => value));

  const label = running
    ? `Scoring ${run.total} queries across ${run.pipelines.length} pipelines`
    : failed
      ? "Tournament stopped"
      : "Tournament paused";

  const detail = running
    ? `${run.done} of ${run.total} scored · about ${eta(run.eta_seconds)} left`
    : failed
      ? `${run.done} of ${run.total} scored · the scores so far are saved`
      : `${run.done} of ${run.total} scored · resume to continue`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink">{label}</p>
        <div className="flex items-center gap-2">
          {running ? (
            <button
              type="button"
              className={SMALL_BTN}
              onClick={onStop}
              disabled={busy}
            >
              Pause
            </button>
          ) : (
            <>
              <button
                type="button"
                className={`${SMALL_BTN} !border-accent !text-accent`}
                onClick={onResume}
                disabled={busy}
              >
                Resume
              </button>
              <button
                type="button"
                className={SMALL_BTN}
                onClick={onDiscard}
                disabled={busy}
                title="Delete this unfinished run and its saved scores"
              >
                Discard
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-2">
        <EvalMeter value={pct} label="Run progress" detail={detail} />
      </div>

      {failed && run.error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-[rgb(var(--brand))]">
          {run.error}
        </p>
      )}

      {disconnected && (
        <p
          role="status"
          className="mt-2 rounded-md border border-[rgb(var(--signal-meta)/0.35)] bg-[rgb(var(--signal-meta)/0.08)] px-2.5 py-1.5 text-[11px] leading-4 text-ink"
        >
          Connection lost, retrying. The tournament keeps running on the
          server.
        </p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Queries done" value={`${run.done}/${run.total}`} />
        <Tile label="Dropped" value={run.dropped} />
        <Tile label="Scoring time" value={clock(run.busy_seconds)} />
        <Tile
          label="Per query"
          value={
            run.seconds_per_query != null
              ? `${run.seconds_per_query.toFixed(1)} s`
              : "…"
          }
        />
      </div>

      {standings.length > 0 && (
        <div className="mt-3 border-t border-[rgb(var(--gray-200))] pt-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.07em] text-muted">
            Live · mean {metric}@{run.top_k} so far (provisional)
          </p>
          <ol className="mt-1.5 space-y-1.5">
            {standings.map(([id, value], index) => (
              <li
                key={id}
                className="grid grid-cols-[1.25rem_minmax(0,9rem)_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs"
              >
                <span className="text-right text-muted">{index + 1}</span>
                <span className="truncate font-semibold text-ink">
                  {name(id)}
                </span>
                <span className="h-2 overflow-hidden rounded-full border border-[rgb(var(--gray-200))] bg-[rgb(var(--gray-100))]">
                  <span
                    className="block h-full rounded-full bg-accent transition-[width] duration-700 ease-out"
                    style={{ width: `${(value / top) * 100}%` }}
                  />
                </span>
                <span className="text-right tabular-nums text-ink">
                  {value.toFixed(3)}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-1.5 text-[11px] leading-4 text-muted">
            These move as queries finish and settle as the sample grows. The
            verdict only comes from the statistical tests at the end.
          </p>
        </div>
      )}

      {running && run.current && (
        <p
          className="mt-2 truncate border-t border-[rgb(var(--gray-200))] pt-2 text-xs text-muted"
          title={run.current.title}
        >
          <span className="mr-2 font-semibold text-accent">Now</span>
          {run.current.title}
        </p>
      )}

      <p className="mt-2 text-[11px] leading-4 text-muted">
        {running
          ? "Safe to close this tab or let the laptop sleep: the run lives on the server and every finished query is saved."
          : "Resume continues from the next unscored query; queries already scored are not repeated."}
      </p>
    </div>
  );
}
