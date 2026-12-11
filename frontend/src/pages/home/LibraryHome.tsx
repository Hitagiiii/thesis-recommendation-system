/**
 * LIBRARY HOME — the Library Mode landing page.
 *
 * Announcements written in the site editor (/admin) appear here, in
 * admin-defined order. The hero search drops straight into the
 * ranked-search page, and the quick links only surface the features
 * the site editor currently shows.
 */

import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import AnnouncementsPanel from "../../components/AnnouncementsPanel";
import {
  SITE_FEATURES,
  type SiteFeatureMeta,
} from "../../data/siteFeatures";
import { useSiteMode } from "../../state/siteMode";
import StaggerIn from "../../components/retro/StaggerIn";

const HOME_LINK_KEYS = ["search", "repository", "library", "faq"];

export default function LibraryHome() {
  const navigate = useNavigate();
  const { mode, stateFor, setMode } = useSiteMode();

  const [query, setQuery] = useState("");

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = query.trim();

    if (!trimmed) {
      return;
    }

    navigate("/repository", {
      state: { mode: "recommend", query: trimmed },
    });
  }

  const quickLinks = SITE_FEATURES.filter(
    (feature) =>
      HOME_LINK_KEYS.includes(feature.key) &&
      stateFor(feature.key) === "shown"
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* ------------------------------------------------------
          HERO
          ------------------------------------------------------ */}

      <StaggerIn>
        <section className="rounded-xl border border-[rgb(var(--gray-200))] bg-surface p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            {mode === "library" ? "Library mode" : mode === "presentation" ? "Re:Search" : "Researcher mode"}
          </p>

          <h1 className="mt-1.5 text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">
            Search the collection
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Enter a topic, a title, or a paper. The system ranks the
            collection for you — no pipeline setup required.
          </p>

          <form
            onSubmit={handleSearch}
            className="mt-5 flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. neural network text similarity"
              aria-label="Search the library"
              className="ui-input h-11 min-w-0 flex-1"
            />

            <button
              type="submit"
              className="ui-button ui-button-primary h-11 shrink-0 px-5"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              Search
            </button>
          </form>
        </section>
      </StaggerIn>

      {/* ------------------------------------------------------
          ANNOUNCEMENTS
          ------------------------------------------------------ */}

      <StaggerIn>
        <AnnouncementsPanel />
      </StaggerIn>

      {/* ------------------------------------------------------
          QUICK LINKS
          ------------------------------------------------------ */}

      {quickLinks.length > 0 && (
        <StaggerIn>
          <section>
            <h2 className="mb-3 text-lg font-semibold text-ink">
              Start here
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              {quickLinks.map((feature) => (
                <QuickLink key={feature.key} feature={feature} />
              ))}
            </div>
          </section>
        </StaggerIn>
      )}

      {/* ------------------------------------------------------
          MODE HINT
          ------------------------------------------------------ */}

      {mode === "library" && (
        <StaggerIn>
          <section className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-[rgb(var(--gray-300))] bg-surfaceAlt p-4 sm:flex-row sm:items-center">
            <p className="text-sm text-muted">
              Need the full toolkit — pipeline battles, weight
              tuning, uploads?
            </p>

            <button
              type="button"
              onClick={() => setMode("researcher")}
              className="ui-button ui-button-secondary shrink-0"
            >
              Switch to Researcher mode
            </button>
          </section>
        </StaggerIn>
      )}
    </div>
  );
}

function QuickLink({ feature }: { feature: SiteFeatureMeta }) {
  return (
    <Link
      to={feature.path}
      className="group flex items-start justify-between gap-3 rounded-lg border border-[rgb(var(--gray-200))] bg-surface p-4 shadow-sm transition-colors hover:border-[rgb(var(--gray-300))] hover:bg-[rgb(var(--gray-50))]"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">
          {feature.label}
        </span>

        <span className="mt-1 block text-sm leading-5 text-muted">
          {feature.blurb}
        </span>
      </span>

      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted transition-colors group-hover:text-accent" aria-hidden="true" />
    </Link>
  );
}
