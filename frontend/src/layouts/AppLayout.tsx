import { Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { getLibrary, getRecommendationIndexStatus } from "../api";

import RecommendationIndexAlert from "../components/RecommendationIndexAlert";
import AccentPicker from "../components/AccentPicker";
import { ProPackHost } from "../components/ProPack";
import DevUnlock from "../components/DevUnlock";

/* The arcade layer is opt-in and code-split: none of these chunks are
   requested until the classic skin is switched on. */
const LiveBackground = lazy(() => import("../components/LiveBackground"));
const MarqueeTicker = lazy(() => import("../components/retro/MarqueeTicker"));
const ScrollFollowPopup = lazy(() => import("../components/retro/ScrollFollowPopup"));
const PixelPet = lazy(() => import("../components/retro/PixelPet"));
const CheatFoliage = lazy(() => import("../components/retro/CheatFoliage"));
const CheatConsole = lazy(() => import("../components/CheatConsole"));
const StatsDrawer = lazy(() => import("../components/StatsDrawer"));

import {
  ClipboardList,
  Compass,
  Cpu,
  Database,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  Library,
  Lock,
  Menu,
  Plus,
  ScrollText,
  Search,
  Settings,
  Sigma,
  Swords,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";

import { useSiteMode } from "../state/siteMode";
import { useLayoutPrefs } from "../state/layoutPrefs";
import { useNerdButtons } from "../state/nerdButtons";
import { useSkin } from "../state/skin";
import { applyStoredGardenFrame } from "../utils/gardenFrame";

/* ============================================================
   APPLICATION SHELL
   A reference-manager chrome: icon rail on the left, one toolbar
   with global search, and the page's own three-pane workspace.
   The rail keeps every destination one keyboard stop away while
   the toolbar holds the actions that apply everywhere.
   ============================================================ */

const SHOW_WALKTHROUGH_TAB = true;
const SHOW_ENGINE_TAB = true;
const SHOW_JOURNEY_TAB = true;
/* Temporary survey tab for the Chapter III evaluation. Flip to false
   (or delete the /questionnaire route) when data collection closes. */
const SHOW_QUESTIONNAIRE_TAB = true;

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  feature: string;
  badge?: boolean;
}

const primaryNav: NavItem[] = [
  { to: "/repository", label: "Library", icon: Database, feature: "repository" },
  { to: "/library", label: "Saved", icon: Library, badge: true, feature: "library" },
  { to: "/upload", label: "Add", icon: Upload, feature: "upload" },
  { to: "/evaluation", label: "Arena", icon: Swords, feature: "arena" },
  { to: "/lab", label: "Lab", icon: FlaskConical, feature: "lab" },
  ...(SHOW_WALKTHROUGH_TAB
    ? [{ to: "/walkthrough", label: "Guide", icon: GraduationCap, feature: "walkthrough" }]
    : []),
  ...(SHOW_ENGINE_TAB
    ? [{ to: "/walkthrough-engine", label: "Engine", icon: Cpu, feature: "engine" }]
    : []),
  ...(SHOW_JOURNEY_TAB
    ? [{ to: "/journey", label: "Journey", icon: Compass, feature: "journey" }]
    : []),
  ...(SHOW_QUESTIONNAIRE_TAB
    ? [{ to: "/questionnaire", label: "Survey", icon: ClipboardList, feature: "survey" }]
    : []),
];

const secondaryNav: NavItem[] = [
  { to: "/faq", label: "Help", icon: HelpCircle, feature: "faq" },
  { to: "/changelog", label: "What's new", icon: ScrollText, feature: "changelog" },
  { to: "/settings", label: "Settings", icon: Settings, feature: "settings" },
];

const ROUTE_TITLES: Record<string, string> = {
  "/home": "Library home",
  "/repository": "All references",
  "/library": "Saved references",
  "/upload": "Add a paper",
  "/evaluation": "Arena",
  "/lab": "Lab",
  "/walkthrough": "Walkthrough",
  "/walkthrough-engine": "Engine",
  "/journey": "Research journey",
  "/questionnaire": "Questionnaire",
  "/faq": "Help",
  "/changelog": "Release notes",
  "/settings": "Settings",
  "/admin": "Site editor",
};

function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: "rgb(var(--brand))" }}
      className={`relative inline-flex items-center justify-center rounded-md font-bold leading-none text-white ${className}`}
    >
      R
      <span
        aria-hidden="true"
        style={{ backgroundColor: "rgb(var(--accent))" }}
        className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white"
      />
    </span>
  );
}

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const contentRef = useRef<HTMLElement | null>(null);

  const { mode, stateFor } = useSiteMode();
  const presenting = mode === "presentation";
  const { prefs } = useLayoutPrefs();
  const { on: nerdOn, setOn: setNerdOn } = useNerdButtons();
  const { classic } = useSkin();

  /* Classic mode keeps the garden frame on its dialogs. */
  useEffect(() => {
    if (classic) {
      applyStoredGardenFrame();
    }
  }, [classic]);

  const [libraryCount, setLibraryCount] = useState(0);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [petVisible, setPetVisible] = useState(() => {
    try {
      return window.localStorage.getItem("paperrec_pet_visible") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    function refreshPet() {
      try {
        setPetVisible(
          window.localStorage.getItem("paperrec_pet_visible") === "1"
        );
      } catch {
        setPetVisible(false);
      }
    }

    window.addEventListener("paperrec-settings-changed", refreshPet);
    window.addEventListener("storage", refreshPet);

    return () => {
      window.removeEventListener("paperrec-settings-changed", refreshPet);
      window.removeEventListener("storage", refreshPet);
    };
  }, []);

  /* ----------------------------------------------------------
     Library count (rail badge + toolbar status)
     ---------------------------------------------------------- */

  useEffect(() => {
    getLibrary()
      .then((entries) => setLibraryCount(entries.length))
      .catch(() => setLibraryCount(0));
  }, []);

  useEffect(() => {
    function handleLibraryChange() {
      getLibrary()
        .then((entries) => setLibraryCount(entries.length))
        .catch(() => setLibraryCount(0));
    }

    window.addEventListener("library-changed", handleLibraryChange);
    return () => window.removeEventListener("library-changed", handleLibraryChange);
  }, []);

  /* ----------------------------------------------------------
     Recommendation index state
     ---------------------------------------------------------- */

  const [recommendationIndexStale, setRecommendationIndexStale] = useState(false);

  async function refreshRecommendationIndexStatus() {
    try {
      const status = await getRecommendationIndexStatus();
      setRecommendationIndexStale(status.stale);
    } catch (error) {
      console.error("Failed to get recommendation index status:", error);
    }
  }

  useEffect(() => {
    refreshRecommendationIndexStatus();

    function handleRecommendationIndexStale() {
      setRecommendationIndexStale(true);
    }

    window.addEventListener(
      "recommendation-index-stale",
      handleRecommendationIndexStale
    );

    return () =>
      window.removeEventListener(
        "recommendation-index-stale",
        handleRecommendationIndexStale
      );
  }, []);

  function handleRebuilt() {
    setRecommendationIndexStale(false);
  }

  /* Close the mobile drawer whenever the route changes. */
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  /* Move focus to the new page so keyboard and screen-reader users do
     not stay on the navigation link they just activated. */
  useEffect(() => {
    contentRef.current?.focus({ preventScroll: true });

    const base = "/" + location.pathname.split("/").filter(Boolean)[0];
    const title =
      ROUTE_TITLES[location.pathname] ??
      ROUTE_TITLES[base] ??
      "Reference library";

    document.title = `${title} · Re:Search`;
  }, [location.pathname]);

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();

    if (!trimmed) {
      navigate("/repository");
      return;
    }

    navigate("/repository", { state: { mode: "recommend", query: trimmed } });
    setQuery("");
  }

  const visiblePrimary = primaryNav.filter(
    (item) => stateFor(item.feature) !== "hidden"
  );
  const visibleSecondary = secondaryNav.filter(
    (item) => stateFor(item.feature) !== "hidden"
  );

  return (
    <div
      data-site-mode={mode}
      id="app-shell"
      className="app-shell flex h-[100dvh] w-full overflow-hidden bg-canvas text-ink"
    >
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {classic && !presenting && (
        <Suspense fallback={null}>
          <LiveBackground />
        </Suspense>
      )}

      {/* ======================================================
          LEFT RAIL — persistent destinations
          ====================================================== */}

      <aside
        className="hidden shrink-0 md:flex"
        aria-label="Re:Search"
      >
        <div className="app-rail">
          <Link
            to="/repository"
            title="Re:Search — BulSU BSMCS"
            aria-label="Re:Search home"
            className="mb-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-white/10"
          >
            <BrandMark className="h-8 w-8 text-sm" />
          </Link>

          <nav
            aria-label="Main navigation"
            className="flex w-full flex-col items-stretch gap-0.5"
          >
            {visiblePrimary.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className="app-rail-link"
                data-locked={stateFor(item.feature) === "locked" || undefined}
                title={
                  stateFor(item.feature) === "locked"
                    ? `${item.label} — available in Researcher mode`
                    : item.label
                }
              >
                {stateFor(item.feature) === "locked" ? (
                  <Lock className="h-[18px] w-[18px]" aria-hidden="true" />
                ) : (
                  <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                )}
                <span className={`max-w-full truncate px-0.5 ${prefs.navLabels ? "" : "sr-only"}`}>
                  {item.label}
                </span>
                {item.badge && libraryCount > 0 && (
                  <span
                    aria-label={`${libraryCount} saved papers`}
                    style={{ backgroundColor: "rgb(var(--brand))" }}
                    className="absolute right-1 top-1 rounded-full px-1.5 text-[9px] font-bold leading-4 text-white"
                  >
                    {libraryCount > 99 ? "99+" : libraryCount}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <nav
            aria-label="Secondary navigation"
            className="mt-auto flex w-full flex-col items-stretch gap-0.5 pt-3"
          >
            {visibleSecondary.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className="app-rail-link"
                title={item.label}
              >
                <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className={`max-w-full truncate px-0.5 ${prefs.navLabels ? "" : "sr-only"}`}>
                  {item.label}
                </span>
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>

      {/* ======================================================
          MAIN COLUMN
          ====================================================== */}

      <div className="app-main-column flex min-w-0 flex-1 flex-col">
        <header className="app-topbar">
          {/* Mobile brand + menu */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              className="app-icon-button"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link
              to="/repository"
              className="flex items-center gap-2"
              aria-label="Re:Search home"
            >
              <BrandMark className="h-7 w-7 text-xs" />
              <span className="text-[15px] font-bold tracking-tight text-ink">
                Re:Search
              </span>
            </Link>
          </div>

          {/* Global library search */}
          <form
            role="search"
            onSubmit={submitSearch}
            className="app-search order-last w-full md:order-none md:w-auto"
          >
            <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search papers, authors, or topics…"
              aria-label="Search the library"
              autoComplete="off"
            />
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <p className="mr-1 hidden items-center gap-1.5 text-xs text-muted lg:flex">
              <span className="font-semibold text-ink">{libraryCount}</span>
              saved
            </p>

            {!presenting && (
              <button
                type="button"
                role="switch"
                aria-checked={nerdOn}
                onClick={() => setNerdOn(!nerdOn)}
                title={
                  nerdOn
                    ? "Hide the Stats for Nerds controls"
                    : "Show the Stats for Nerds controls"
                }
                aria-label="Stats for Nerds"
                className={`app-icon-button hidden lg:inline-flex ${
                  nerdOn ? "bg-accentSoft text-accent" : ""
                }`}
              >
                <Sigma className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            )}

            <AccentPicker />

            {stateFor("upload") === "shown" && (
              <Link
                to="/upload"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-semibold text-onAccent shadow-sm transition-[filter] hover:brightness-110"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Add new</span>
                <span className="sr-only sm:hidden">Add new paper</span>
              </Link>
            )}
          </div>
        </header>

        {/* Mobile navigation drawer */}
        {menuOpen && (
          <nav
            id="mobile-nav"
            aria-label="Mobile navigation"
            className="app-mobile-nav md:hidden"
          >
            {[...visiblePrimary, ...visibleSecondary].map((item) => (
              <NavLink key={item.to} to={item.to}>
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
                {item.badge && libraryCount > 0 && (
                  <span className="collection-count">{libraryCount}</span>
                )}
              </NavLink>
            ))}
          </nav>
        )}

        {classic && !presenting && (
          <Suspense fallback={null}>
            <MarqueeTicker />
          </Suspense>
        )}

        <RecommendationIndexAlert
          visible={recommendationIndexStale}
          onRebuilt={handleRebuilt}
        />

        {/* ====================================================
            PAGE CONTENT
            ==================================================== */}

        <main
          id="main-content"
          ref={contentRef}
          key={`page:${location.pathname}`}
          tabIndex={-1}
          className="app-content animate-route-in"
        >
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>

          <span className="katana-blade-wrap" aria-hidden="true">
            <span
              key={`blade:${location.pathname}`}
              className="katana-blade"
            />
          </span>
        </main>
      </div>

      {/* The pet is its own opt-in setting; the rest of the arcade layer
          stays classic-only. Rendering it only when enabled also keeps
          its lazy chunk out of the default load. */}
      {!presenting && petVisible && (
        <Suspense fallback={null}>
          <PixelPet />
        </Suspense>
      )}

      {classic && !presenting && (
        <Suspense fallback={null}>
          <CheatFoliage />
          <CheatConsole />
          <StatsDrawer />
          <ScrollFollowPopup
            key={`scroll:${location.pathname}`}
            target={contentRef}
          />
        </Suspense>
      )}

      {presenting && <DevUnlock />}
      <ProPackHost />
    </div>
  );
}
