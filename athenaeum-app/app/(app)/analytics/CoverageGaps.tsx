"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Search,
  Upload,
  X,
} from "lucide-react";
import { coverageTarget, type CoverageGap } from "@/lib/analytics-overview";
import styles from "./coverage.module.css";

const number = new Intl.NumberFormat("en-IN");
const names = new Intl.Collator("en-IN", {
  numeric: true,
  sensitivity: "base",
});
const unassigned = "unassigned";

function searchText(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function departmentKey(subject: CoverageGap) {
  const name = subject.department?.trim();
  return name ? `department:${name}` : unassigned;
}

function departmentName(key: string) {
  return key === unassigned
    ? "Department not set"
    : key.slice("department:".length);
}

export function CoverageGaps({
  gaps,
  totalSubjects,
}: {
  gaps: CoverageGap[];
  totalSubjects: number;
}) {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [zeroOnly, setZeroOnly] = useState(false);
  const coverageHeading = useRef<HTMLHeadingElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const terms = searchText(query.trim()).split(/\s+/).filter(Boolean);
  const departments = new Set(gaps.map(departmentKey));
  if (department) departments.add(department);
  const departmentOptions = [...departments].sort((a, b) =>
    names.compare(departmentName(a), departmentName(b)),
  );
  const filtered = gaps
    .filter((subject) => {
      if (department && departmentKey(subject) !== department) return false;
      if (zeroOnly && subject.resource_count > 0) return false;
      const haystack = searchText(`${subject.name} ${subject.code ?? ""}`);
      return terms.every((term) => haystack.includes(term));
    })
    .sort(
      (a, b) =>
        a.resource_count - b.resource_count ||
        names.compare(a.name, b.name) ||
        names.compare(a.code ?? "", b.code ?? ""),
    );
  const hasFilters = terms.length > 0 || department !== "" || zeroOnly;

  useEffect(() => {
    // A direct fragment can load before the async overview has mounted the section.
    if (
      window.location.hash !== "#coverage-gaps" ||
      document.activeElement !== document.body
    )
      return;
    coverageHeading.current?.focus({ preventScroll: true });
    coverageHeading.current?.scrollIntoView({ block: "start" });
  }, []);

  function clearQuery() {
    setQuery("");
    searchInput.current?.focus();
  }

  function clearFilters() {
    clearQuery();
    setDepartment("");
    setZeroOnly(false);
  }

  if (totalSubjects > 0 && gaps.length === 0) {
    return (
      <section className={styles.complete} aria-labelledby="coverage-gaps">
        <CheckCircle2 aria-hidden="true" />
        <div>
          <h2 ref={coverageHeading} tabIndex={-1} id="coverage-gaps">No coverage gaps</h2>
          <p>{totalSubjects === 1 ? "The recorded subject has" : `All ${number.format(totalSubjects)} subjects have`} at least {coverageTarget} ready resources across all formats.</p>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.coverage} aria-labelledby="coverage-gaps">
      <header className={styles.header}>
        <h2 id="coverage-gaps" ref={coverageHeading} tabIndex={-1}>
          Curriculum coverage gaps
        </h2>
        <p>Subjects with fewer than {coverageTarget} ready resources.</p>
      </header>

      {gaps.length > 0 ? (
        <>
          <div
            className={styles.filters}
            role="search"
            aria-label="Find coverage gaps"
          >
            <div className={styles.search}>
              <Search aria-hidden="true" />
              <input
                ref={searchInput}
                type="search"
                aria-label="Search by subject or code"
                placeholder="Subject name or code"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={clearQuery}
                >
                  <X aria-hidden="true" />
                </button>
              )}
            </div>

            <label className={styles.department}>
              <span className="sr-only">Filter by department</span>
              <select
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
              >
                <option value="">All departments</option>
                {departmentOptions.map((key) => (
                  <option key={key} value={key}>
                    {departmentName(key)}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </label>

            <label className={styles.zeroOnly}>
              <input
                type="checkbox"
                checked={zeroOnly}
                onChange={(event) => setZeroOnly(event.target.checked)}
              />
              Zero ready resources
            </label>
          </div>

          <div className={styles.results}>
            <p role="status">
              {hasFilters ? `${number.format(filtered.length)} of ` : ""}
              {number.format(gaps.length)} coverage{" "}
              {gaps.length === 1 ? "gap" : "gaps"}
            </p>
            {hasFilters && (
              <button
                type="button"
                className={styles.clear}
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </div>

          {filtered.length > 0 ? (
            <ul className={styles.list} role="list">
              {filtered.map((subject) => (
                <li className={styles.row} key={subject.id}>
                  <div className={styles.subject}>
                    <h3 id={`coverage-subject-${subject.id}`}>
                      {subject.name}
                    </h3>
                    <p>
                      {subject.code?.trim() && (
                        <span className={styles.code}>
                          {subject.code.trim()}
                        </span>
                      )}
                      <span>{departmentName(departmentKey(subject))}</span>
                    </p>
                  </div>

                  <div
                    className={styles.progress}
                    data-critical={subject.resource_count === 0}
                  >
                    <p>
                      <strong>
                        {subject.resource_count} of {coverageTarget}
                      </strong>{" "}
                      ready
                    </p>
                    <div
                      className={styles.segments}
                      aria-hidden="true"
                      style={{
                        gridTemplateColumns: `repeat(${coverageTarget}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: coverageTarget }, (_, index) => (
                        <span
                          key={index}
                          data-filled={index < subject.resource_count}
                        />
                      ))}
                    </div>
                  </div>

                  <Link
                    className={styles.upload}
                    href={{ pathname: "/upload", query: { subject: subject.id } }}
                    aria-label={`Upload resource for ${subject.name}`}
                  >
                    <Upload aria-hidden="true" /> Upload resource
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className={styles.empty}>
              <Search aria-hidden="true" />
              <h3>No matching gaps</h3>
              <p>Try a different subject, code, or department.</p>
            </div>
          )}
        </>
      ) : (
        <div className={styles.empty}>
          <BookOpen aria-hidden="true" />
          <h3>No subjects recorded</h3>
          <p>Coverage will appear once subjects are added.</p>
        </div>
      )}
    </section>
  );
}
