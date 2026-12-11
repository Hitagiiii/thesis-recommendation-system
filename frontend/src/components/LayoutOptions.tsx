import { useLayoutPrefs, type LayoutPreset } from "../state/layoutPrefs";

/* ============================================================
   LAYOUT OPTIONS — the shared panel-visibility control.
   A compact segmented switcher with four presets:
     FULL    sidebar + details
     LIST    bare list, both panes hidden
     FILTERS sidebar only
     DETAILS details pane only
   The preference lives in layoutPrefs state, so the choice made
   here applies to every multi-pane tab (Repository, Search).
   ============================================================ */

const OPTIONS: { id: LayoutPreset; label: string; hint: string }[] = [
  { id: "full", label: "All", hint: "Filters and details" },
  { id: "list", label: "List", hint: "Hide both side panes" },
  { id: "filters", label: "Filters", hint: "Filters only" },
  { id: "details", label: "Details", hint: "Details only" },
];

export default function LayoutOptions() {
  const { preset, setPreset } = useLayoutPrefs();

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-semibold text-muted">View</span>

      <div
        role="group"
        aria-label="Workspace layout"
        className="inline-flex items-center rounded-md border border-[rgb(var(--gray-200))] bg-surface p-0.5"
      >
        {OPTIONS.map((option) => {
          const active = preset === option.id;

          return (
            <button
              key={option.id}
              type="button"
              title={option.hint}
              aria-pressed={active}
              onClick={() => setPreset(option.id)}
              className={`min-h-8 rounded-[4px] px-2.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-accentSoft text-accent"
                  : "text-muted hover:bg-[rgb(var(--gray-100))] hover:text-ink"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
