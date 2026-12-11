import { Suspense, lazy } from "react";
import { Outlet } from "react-router-dom";
import { BookOpenCheck, Library, Sparkles } from "lucide-react";

import { useSkin } from "../state/skin";

const PixelPet = lazy(() => import("../components/retro/PixelPet"));

export default function AuthLayout() {
  const { classic } = useSkin();

  return (
    <div className="grid min-h-[100dvh] bg-canvas text-ink lg:grid-cols-[minmax(0,1fr)_minmax(440px,0.82fr)]">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#16283a] p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 15% 0%, rgb(15 98 168 / 0.55), transparent 60%), radial-gradient(ellipse 70% 50% at 90% 100%, rgb(200 16 46 / 0.18), transparent 60%)",
          }}
        />

        <div className="relative">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              style={{ backgroundColor: "rgb(var(--brand))" }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-lg font-bold text-white"
            >
              R
            </span>
            <div>
              <p className="text-lg font-bold leading-tight tracking-tight">
                Re:Search
              </p>
              <p className="text-xs font-medium text-white/60">
                BulSU BSMCS Reference Library
              </p>
            </div>
          </div>

          <h1 className="mt-14 max-w-md text-[34px] font-bold leading-[1.15] tracking-tight">
            Every paper in your research, organized in one place.
          </h1>

          <p className="mt-4 max-w-sm text-[15px] leading-6 text-white/70">
            Search the collection, keep what matters, and let the
            ranking engine surface the work that belongs beside it.
          </p>

          <ul className="mt-9 space-y-4 text-sm text-white/85">
            <li className="flex items-start gap-3">
              <Library className="mt-0.5 h-4 w-4 shrink-0 text-[#8fc3ef]" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-white">A real library layout.</strong>{" "}
                Collections, a reference table, and the full record side by side.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#8fc3ef]" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-white">Ranked discovery.</strong>{" "}
                Six recommendation pipelines, compared in one workspace.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8fc3ef]" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-white">Built for the defense.</strong>{" "}
                Every result is traceable back to the collection.
              </span>
            </li>
          </ul>
        </div>

        {/* Abstract three-pane preview */}
        <div
          aria-hidden="true"
          className="relative mt-12 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-3 shadow-2xl"
        >
          <div className="flex h-44 gap-2">
            <div className="w-1/4 space-y-2 rounded-md bg-white/[0.06] p-2">
              <div className="h-2 w-3/4 rounded bg-white/20" />
              <div className="h-2 w-1/2 rounded bg-white/10" />
              <div className="h-2 w-2/3 rounded bg-white/10" />
              <div className="h-2 w-1/2 rounded bg-white/10" />
            </div>
            <div className="flex-1 space-y-2 rounded-md bg-white/[0.08] p-2">
              <div className="h-2 w-1/3 rounded bg-white/25" />
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-[#8fc3ef]/70" />
                  <div className="h-2 flex-1 rounded bg-white/15" />
                  <div className="h-2 w-8 rounded bg-white/10" />
                </div>
              ))}
            </div>
            <div className="w-1/4 space-y-2 rounded-md bg-white/[0.06] p-2">
              <div className="h-2 w-2/3 rounded bg-white/20" />
              <div className="h-2 w-full rounded bg-white/10" />
              <div className="h-2 w-5/6 rounded bg-white/10" />
            </div>
          </div>
        </div>

        <p className="relative mt-8 text-xs text-white/45">
          BulSU College of Science — BS Computer Science
        </p>
      </aside>

      {/* Form column */}
      <main className="flex min-h-[100dvh] flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center gap-2 lg:hidden">
          <span
            aria-hidden="true"
            style={{ backgroundColor: "rgb(var(--brand))" }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-bold text-white"
          >
            R
          </span>
          <div>
            <p className="text-sm font-bold leading-tight text-ink">Re:Search</p>
            <p className="text-[11px] text-muted">BulSU BSMCS</p>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">
            <Outlet />
          </div>
        </div>

        <p className="text-center text-xs text-muted">
          Re:Search · BulSU BSMCS · {new Date().getFullYear()}
        </p>
      </main>

      {classic && (
        <Suspense fallback={null}>
          <PixelPet />
        </Suspense>
      )}
    </div>
  );
}
