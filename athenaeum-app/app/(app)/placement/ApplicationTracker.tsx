"use client";

import { useRef } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  CalendarDays,
  FileText,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import styles from "./applications.module.css";
import placement from "./placement.module.css";

export interface PlacementApplication {
  id?: string;
  drive_id: string;
  company_name: string;
  role: string;
  applied_at: string;
  status: string;
  status_label: string;
  next_step: string;
}

interface ApplicationTrackerProps {
  search: string;
  setSearch: (value: string) => void;
  applications: PlacementApplication[];
  onBrowseDrives: () => void;
  onPrepare: (company: string, role: string) => void;
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

function appliedTime(application: PlacementApplication) {
  const timestamp = Date.parse(application.applied_at);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function ApplicationTracker({
  search,
  setSearch,
  applications,
  onBrowseDrives,
  onPrepare,
}: ApplicationTrackerProps) {
  const searchInput = useRef<HTMLInputElement>(null);
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = applications
    .map((application) => ({
      application,
      timestamp: appliedTime(application),
      statusLabel: application.status_label?.trim() || "Status unavailable",
    }))
    .filter(({ application, statusLabel }) => {
      const searchable = [
        application.id,
        application.company_name,
        application.role,
        statusLabel,
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => searchable.includes(term));
    })
    .sort((first, second) => {
      if (first.timestamp === second.timestamp) return 0;
      return (second.timestamp ?? -Infinity) - (first.timestamp ?? -Infinity);
    });

  function clearSearch() {
    setSearch("");
    searchInput.current?.focus();
  }

  return (
    <section
      className={styles.tracker}
      aria-labelledby="application-tracker-title"
    >
      <header className={styles.header}>
        <div>
          <h2 id="application-tracker-title">My applications</h2>
          <p>
            Check your status and the latest recorded next step for each role.
          </p>
        </div>
        {applications.length > 0 && (
          <div
            role="search"
            aria-label="Search applications"
            className={placement.search}
          >
            <Search aria-hidden="true" />
            <input
              ref={searchInput}
              type="search"
              aria-label="Search applications by company, role or status"
              placeholder="Company, role, status or receipt"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear application search"
                onClick={clearSearch}
              >
                <X aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </header>

      {applications.length === 0 ? (
        <div className={placement.empty}>
          <FileText aria-hidden="true" />
          <h3>No applications yet</h3>
          <p>Browse recruitment drives to find a role that fits.</p>
          <button
            type="button"
            className={placement.secondary}
            onClick={onBrowseDrives}
          >
            Browse drives <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <>
          <p role="status" className={styles.count}>
            {terms.length
              ? `${shown.length} of ${applications.length}`
              : applications.length}{" "}
            {applications.length === 1 ? "application" : "applications"}
          </p>
          {shown.length > 0 ? (
            <ul className={styles.list} role="list">
              {shown.map(({ application, timestamp, statusLabel }) => (
                <li key={application.drive_id} className={styles.card}>
                  <article
                    id={`application-${application.drive_id}`}
                    tabIndex={-1}
                    className={placement.receipt}
                    aria-label={`${application.role} at ${application.company_name}`}
                  >
                    <div className={styles.identity}>
                      <p className={styles.company}>
                        {application.company_name}
                      </p>
                      <h3>{application.role}</h3>
                      <div className={styles.meta}>
                        <span
                          className={styles.badge}
                          data-status={application.status}
                        >
                          <span className={styles.dot} aria-hidden="true" />
                          <span className="sr-only">Current status </span>
                          {statusLabel}
                        </span>
                        <span className={styles.date}>
                          <CalendarDays aria-hidden="true" />
                          {timestamp === null ? (
                            "Submission date unavailable"
                          ) : (
                            <>
                              Submitted{" "}
                              <time dateTime={application.applied_at}>
                                {dateFormat.format(timestamp)}
                              </time>
                            </>
                          )}
                        </span>
                      </div>
                      {application.id && <p className={styles.reference}>Receipt <code>{application.id}</code></p>}
                    </div>

                    <div className={styles.nextStep}>
                      <span className={styles.stepIcon}>
                        <ArrowDownRight aria-hidden="true" />
                      </span>
                      <div>
                        <p className={styles.stepLabel}>Next step on record</p>
                        <p>
                          {application.next_step?.trim() ||
                            "No next step posted."}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`${placement.secondary} ${styles.prep}`}
                      onClick={() =>
                        onPrepare(application.company_name, application.role)
                      }
                      aria-label={`Interview prep for ${application.role} at ${application.company_name}`}
                    >
                      <Sparkles aria-hidden="true" /> Interview prep
                    </button>
                  </article>
                </li>
              ))}
            </ul>
          ) : (
            <div className={placement.empty}>
              <Search aria-hidden="true" />
              <h3>No matching applications</h3>
              <p>Try a different company, role, or status.</p>
              <button
                type="button"
                className={placement.secondary}
                onClick={clearSearch}
              >
                Clear search
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
