/**
 * ANNOUNCEMENTS PANEL — the staff announcements block.
 *
 * Shown on the Library Home page and (Library mode only) on the
 * Search page, since the RE:SEARCH home button now lands on the
 * librarian search. Data comes from the site editor (/admin).
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getAnnouncements, type Announcement } from "../api";
import StaggerIn from "./retro/StaggerIn";
import { AlertTriangle, Star } from "lucide-react";

const LEVEL_LABEL: Record<Announcement["level"], string> = {
  info: "NOTICE",
  important: "IMPORTANT",
  event: "EVENT",
};

export default function AnnouncementsPanel({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [announcements, setAnnouncements] = useState<
    Announcement[] | null
  >(null);

  useEffect(() => {
    getAnnouncements()
      .then(setAnnouncements)
      .catch(() => setAnnouncements([]));
  }, []);

  return (
    <section data-tips="library-announcements">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            Announcements
          </h2>

          <p className="mt-1 text-sm text-muted">
            Posted by the library staff.
          </p>
        </div>

        <Link
          to="/admin"
          className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted hover:text-accent"
        >
          Site editor →
        </Link>
      </div>

      {announcements === null ? (
        <p className="rounded-lg border border-dashed border-[rgb(var(--gray-300))] bg-surfaceAlt px-4 py-6 text-center text-sm text-muted">
          Loading announcements…
        </p>
      ) : announcements.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[rgb(var(--gray-300))] bg-surfaceAlt px-6 py-10 text-center">
          <Star className="mx-auto h-5 w-5 text-muted" aria-hidden="true" />

          <p className="mt-3 text-sm font-semibold text-ink">
            No announcements yet
          </p>

          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Library staff can add announcements in the site editor.
            New announcements appear here for everyone.
          </p>
        </div>
      ) : (
        <ul
          className={`flex flex-col gap-3 ${
            compact ? "" : "lg:grid lg:grid-cols-2"
          }`}
        >
          {announcements.map((announcement) => (
            <li key={announcement.id}>
              <StaggerIn index={announcements.indexOf(announcement)}>
                <div
                  data-announcement-level={announcement.level}
                  className={`h-full rounded-lg border p-4 shadow-sm ${
                    announcement.level === "important"
                      ? "border-[rgb(214_170_176)] bg-surface"
                      : announcement.level === "event"
                        ? "border-dashed border-[rgb(var(--gray-300))] bg-surfaceAlt text-ink"
                        : "border-[rgb(var(--gray-200))] bg-surface text-ink"
                  }`}
                  style={
                    announcement.level === "important"
                      ? { borderLeft: "3px solid rgb(176 32 50)" }
                      : undefined
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.05em] ${
                        announcement.level === "important"
                          ? "bg-[rgb(253_242_243)] text-[rgb(160_30_45)]"
                          : "bg-[rgb(var(--gray-100))] text-muted"
                      }`}
                    >
                      {announcement.level === "important" ? (
                        <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                      ) : null}
                      {LEVEL_LABEL[announcement.level]}
                    </span>

                    <p className="min-w-0 flex-1 text-sm font-semibold">
                      {announcement.title}
                    </p>
                  </div>

                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted">
                    {announcement.body}
                  </p>
                </div>
              </StaggerIn>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}