"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  compareDeadlines,
  matchesRequirements,
  parseCgpa,
  getDriveAvailability,
  isDriveOpen,
  type PlacementDrive,
} from "./placement-drive";
import styles from "./placement.module.css";

const driveTypes = [
  { value: "all", label: "All types" },
  { value: "full_time", label: "Full-time" },
  { value: "internship", label: "Internship" },
];

const availabilityLabels = {
  open: "Open",
  closing: "Closing soon",
  closed: "Closed",
  unavailable: "Unavailable",
};

const deadlineFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
  timeZoneName: "short",
});

interface DriveCatalogProps {
  drives: PlacementDrive[];
  appliedDriveIds: Set<string>;
  applyingDriveId: string | null;
  isDemo: boolean;
  canApply: boolean;
  onTrack: (id: string) => void;
  onApply: (drive: PlacementDrive) => void;
  onPrepare: (company: string, role: string) => void;
}

export function DriveCatalog({
  drives,
  appliedDriveIds,
  applyingDriveId,
  isDemo,
  canApply,
  onTrack,
  onApply,
  onPrepare,
}: DriveCatalogProps) {
  const [review, setReview] = useState<PlacementDrive | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (review) dialog.current?.showModal();
  }, [review]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [scope, setScope] = useState("all");
  const [branch, setBranch] = useState("");
  const [cgpa, setCgpa] = useState("");
  const score = parseCgpa(cgpa);
  const invalidScore = Number.isNaN(score);
  const branches = [...new Set(drives.flatMap(drive => drive.eligible_branches))].sort();

  const [now, setNow] = useState(() => Date.now());
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const nextDeadline = Math.min(
      ...drives
        .filter((drive) => isDriveOpen(drive, now))
        .map((drive) => Date.parse(drive.deadline)),
    );
    if (!Number.isFinite(nextDeadline)) return;
    const delay = Math.max(0, nextDeadline - Date.now());
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(delay, 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [drives, now]);

  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const availableTypes = [
    ...driveTypes,
    ...Array.from(new Set(drives.map((drive) => drive.employment_type)))
      .filter((value) => !driveTypes.some((item) => item.value === value))
      .map((value) => ({ value, label: value.replaceAll("_", " ") })),
  ];
  const matches = drives.filter((drive) => {
    if (type !== "all" && drive.employment_type !== type) return false;
    if (!matchesRequirements(drive, branch, invalidScore ? null : score)) return false;
    const searchable = [
      drive.company_name,
      drive.role,
      drive.location,
      ...drive.eligible_branches,
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => searchable.includes(term));
  }).sort((a, b) => compareDeadlines(a, b, now));
  const available = matches.filter(drive => isDriveOpen(drive, now));
  const scopes = [
    { value: "all", label: "All drives", items: matches },
    { value: "open", label: "Open", items: available },
    { value: "new", label: "Open · not applied", items: available.filter(drive => !appliedDriveIds.has(drive.id)) },
  ];
  const filtered = scopes.find(item => item.value === scope)?.items ?? matches;
  const hasFilters = terms.length > 0 || type !== "all" || scope !== "all" || branch || cgpa;

  function clearFilters() {
    setSearch("");
    setType("all");
    setScope("all");
    setBranch("");
    setCgpa("");
    searchInput.current?.focus();
  }

  return (
    <section className={styles.catalog} aria-label="Recruitment drives">
      <div
        className={styles.filters}
        role="search"
        aria-label="Search recruitment drives"
      >
        <div className={styles.finder}>
          <h2>Find a drive</h2>
          <div role="group" aria-label="Drive availability" className={styles.scopes}>
            {scopes.map(item => (
              <button key={item.value} type="button" aria-pressed={scope === item.value}
                onClick={() => setScope(item.value)}>
                {item.label} <span>{item.items.length}</span>
              </button>
            ))}
          </div>
        </div>
        <div className={styles.search}>
          <Search aria-hidden="true" />
          <input
            ref={searchInput}
            type="search"
            aria-label="Search by company, role, location or branch"
            placeholder="Company, role, location or branch"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearch("");
                searchInput.current?.focus();
              }}
            >
              <X aria-hidden="true" />
            </button>
          )}
        </div>
        <div className={styles.filterOptions}>
          <label className={styles.typeFilter}>
            <span className="sr-only">Employment type</span>
            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              {availableTypes.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <label className={styles.typeFilter}>
            <span className="sr-only">Your branch</span>
            <select value={branch} onChange={event => setBranch(event.currentTarget.value)}>
              <option value="">All branches</option>
              {branches.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <label className={styles.score}>
            <span>CGPA</span>
            <input type="text" inputMode="decimal" autoComplete="off"
              aria-label="Your CGPA" placeholder="0–10" value={cgpa}
              aria-invalid={invalidScore} aria-describedby="criteria-note"
              onChange={event => setCgpa(event.currentTarget.value)} />
          </label>
        </div>
        <div className={styles.hint}>
          <p id="criteria-note" role={invalidScore ? "alert" : undefined}>
            {invalidScore ? "Enter a CGPA from 0 to 10. The CGPA filter is off."
              : branch || score !== null
                ? "Only drives listing matching requirements are shown. Check the full criteria before applying."
                : "Filter by your branch and CGPA, or leave both blank to browse."}
          </p>
          {hasFilters && <button type="button" onClick={clearFilters}>Clear filters</button>}
        </div>
      </div>

      <div className={styles.resultBar}>
        <h2>Recruitment drives</h2>
        <p role="status">
          {filtered.length} of {drives.length}{" "}
          {drives.length === 1 ? "drive" : "drives"}{" "}
          <span aria-hidden="true">·</span> Upcoming deadlines first
        </p>
      </div>

      {filtered.length ? (
        <div className={styles.cards}>
          {filtered.map((drive) => {
            const availability = getDriveAvailability(drive, now);
            const open = isDriveOpen(drive, now);
            const applied = appliedDriveIds.has(drive.id);
            const deadline = Date.parse(drive.deadline);
            const employment = availableTypes.find(
              ({ value }) => value === drive.employment_type,
            )?.label;

            return (
              <article key={drive.id} className={styles.card}>
                <header className={styles.cardHeader}>
                  <span className={styles.monogram} aria-hidden="true">
                    {drive.company_name.slice(0, 2).toUpperCase()}
                  </span>
                  <p className={styles.company}>{drive.company_name}</p>
                  <h3 className={styles.role}>{drive.role}</h3>
                  <span
                    className={styles.badge}
                    data-availability={availability}
                  >
                    {availabilityLabels[availability]}
                  </span>
                </header>

                <p className={styles.description}>{drive.job_description}</p>

                <dl className={styles.facts}>
                  <div>
                    <dt>Compensation</dt>
                    <dd>{drive.ctc}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{drive.location}</dd>
                  </div>
                  <div>
                    <dt>Employment</dt>
                    <dd>{employment}</dd>
                  </div>
                  <div>
                    <dt>Minimum CGPA</dt>
                    <dd>{drive.min_cgpa ?? "See drive notice"}</dd>
                  </div>
                  <div className={styles.branches}>
                    <dt>Eligible branches</dt>
                    <dd>
                      {drive.eligible_branches.join(", ") || "See drive notice"}
                    </dd>
                  </div>
                </dl>

                {drive.eligibility_criteria && <p className={styles.description}>{drive.eligibility_criteria}</p>}
                {drive.rounds.length > 0 && (
                  <details className={styles.rounds}>
                    <summary>
                      <span>
                        Selection process{" "}
                        <span className={styles.roundCount}>
                          · {drive.rounds.length}{" "}
                          {drive.rounds.length === 1 ? "round" : "rounds"}
                        </span>
                      </span>
                      <ChevronDown aria-hidden="true" />
                    </summary>
                    <ol>
                      {drive.rounds.map((round, index) => (
                        <li key={`${index}-${round}`}>{round}</li>
                      ))}
                    </ol>
                  </details>
                )}

                <footer className={styles.cardFooter}>
                  <div className={styles.deadline}>
                    <CalendarDays aria-hidden="true" />
                    <div>
                      <span>
                        {availability === "closed" && deadline <= now
                          ? "Deadline passed"
                          : "Application deadline"}
                      </span>
                      {Number.isFinite(deadline) ? (
                        <time dateTime={drive.deadline}>
                          {deadlineFormat.format(deadline)}
                        </time>
                      ) : (
                        "Date to be announced"
                      )}
                    </div>
                  </div>
                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={styles.secondary}
                      onClick={() => onPrepare(drive.company_name, drive.role)}
                      aria-label={`Interview prep for ${drive.company_name}`}
                    >
                      <Sparkles aria-hidden="true" /> Prep
                    </button>
                    {applied ? (
                      <button type="button" className={styles.applied}
                        aria-label={`Track application for ${drive.role} at ${drive.company_name}`}
                        onClick={() => onTrack(drive.id)}>
                        <Check aria-hidden="true" /> Applied <ArrowUpRight aria-hidden="true" />
                      </button>
                    ) : (
                      canApply && open && (
                        <button
                          type="button"
                          className={styles.primary}
                          disabled={applyingDriveId !== null}
                          onClick={() => setReview(drive)}
                        >
                          {applyingDriveId === drive.id
                            ? "Applying…"
                            : isDemo
                              ? "Try applying"
                              : "Apply"}
                          <ArrowUpRight aria-hidden="true" />
                        </button>
                      )
                    )}
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <div className={styles.empty}>
          <BriefcaseBusiness aria-hidden="true" />
          <h3>{hasFilters ? "No matching drives" : "No drives listed"}</h3>
          <p>
            {hasFilters
              ? "Try a different search or clear your filters."
              : "Check back when recruitment drives are posted."}
          </p>

        </div>
      )}
      {review && (
        <dialog ref={dialog} className={styles.review} aria-labelledby="review-title"
          onClose={() => setReview(null)}>
          <p className={styles.reviewLabel}>{isDemo ? "Practice application" : "Review application"}</p>
          <h2 id="review-title">{review.role}</h2>
          <p>{review.company_name} · {review.location}</p>
          <dl>
            <div><dt>Deadline</dt><dd>{deadlineFormat.format(new Date(review.deadline))}</dd></div>
            <div><dt>Minimum CGPA</dt><dd>{review.min_cgpa ?? "Not listed"}</dd></div>
            <div><dt>Branches</dt><dd>{review.eligible_branches.join(", ") || "Check with the placement office"}</dd></div>
          </dl>
          {review.eligibility_criteria && <p>{review.eligibility_criteria}</p>}
          <p>{isDemo ? "This sample stays in this session." :
            "Your application will be saved for campus review. The placement office confirms eligibility."}</p>
          <div className={styles.reviewActions}>
            <button type="button" className={styles.secondary} onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="button" className={styles.primary} disabled={!isDriveOpen(review, now)}
              onClick={() => { dialog.current?.close(); onApply(review); }}>
              {!isDriveOpen(review, now) ? "Drive closed" : isDemo ? "Try application" : "Submit application"}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
