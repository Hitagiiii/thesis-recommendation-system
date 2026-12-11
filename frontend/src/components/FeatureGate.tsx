/**
 * FEATURE GATE — route guard for Library Mode feature states.
 *
 * Researcher mode passes everything through. In Library mode a
 * "shown" feature renders normally; "locked" and "hidden" features
 * render a padlock panel with a switch-mode call to action, so a
 * stale bookmark can't skip the site editor's lineup.
 */

import type { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";

import { featureByKey } from "../data/siteFeatures";
import { useSiteMode } from "../state/siteMode";
import { Lock } from "./retro/PixelIcons";

export default function FeatureGate({
  feature,
  children,
}: {
  feature: string;
  children: ReactNode;
}) {
  const { mode, stateFor, setMode } = useSiteMode();
  const state = stateFor(feature);

  if (state === "shown") {
    return <>{children}</>;
  }

  // The shipped build has no switch to offer: send them somewhere that works.
  if (mode === "presentation") return <Navigate to="/repository" replace />;

  const meta = featureByKey(feature);
  const label = meta?.label ?? "This area";

  return (
    <div
      data-feature-gate={feature}
      data-feature-state={state}
      className="mx-auto mt-10 w-full max-w-xl rounded-xl border border-[rgb(var(--gray-200))] bg-surface p-8 text-center shadow-sm"
    >
      <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[rgb(var(--gray-100))]">
        <Lock className="h-6 w-6 text-muted" aria-hidden="true" />
      </span>

      <h1 className="text-xl font-semibold leading-snug text-ink">
        {label} lives in Researcher mode
      </h1>

      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">
        {state === "locked"
          ? "The library side keeps the essentials — search, browse, saved papers, and help. Unlock the full toolkit by switching modes."
          : "The site editor has this area out of the current library lineup. You can still open it from Researcher mode."}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setMode("researcher")}
          className="ui-button ui-button-primary"
        >
          Switch to Researcher mode
        </button>

        <Link to="/home" className="ui-button ui-button-secondary">
          Back to Library Home
        </Link>
      </div>
    </div>
  );
}
