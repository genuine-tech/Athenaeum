"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleAlert, Layers, Search, X, Upload, ArrowDownWideNarrow } from "lucide-react";
import type { SubjectBreakdown } from "@/lib/analytics-overview";
import { formatBreakdown, formatShare } from "./format-breakdown";
import styles from "./formats.module.css";

const number = new Intl.NumberFormat("en-IN");

export function ResourceFormats({
  readyResources,
  distribution,
  subjects,
}: {
  readyResources: number;
  distribution: Record<string, number>;
  subjects?: SubjectBreakdown[];
}) {
  const [selectedKey, setSelectedKey] = useState("");
  const [query, setQuery] = useState("");
  const [leastFirst, setLeastFirst] = useState(false);
  const entries = formatBreakdown(readyResources, distribution);
  const selected = entries?.find(({ key }) => key === selectedKey);
  const total = selected?.count ?? readyResources;
  const format = selected?.key.slice("format:".length);
  const key = selected?.key === "unclassified" ? "" : format;
  const rows = (subjects ?? []).map(subject => ({
    ...subject,
    count: key === undefined ? subject.resource_count : Object.hasOwn(subject.formats, key) ? subject.formats[key] : 0,
  }));
  const unassigned = total - rows.reduce((sum, row) => sum + row.count, 0);
  const filtered = rows.filter(row =>
    [row.name, row.code, row.department].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  ).sort((a, b) => (leastFirst ? a.count - b.count : b.count - a.count) || a.name.localeCompare(b.name));
  const queryType = selected?.browseType ? { type: selected.browseType } : {};
  const canBrowse = !selected || !!selected.browseType;
  const toggle = (value: string) => setSelectedKey(previous => previous === value ? "" : value);

  return (
    <>
      <section className={styles.section} aria-labelledby="resource-formats-title">
        <header className={styles.header}>
          <h2 id="resource-formats-title">Resource formats</h2>
          <p>Choose a format to explore its subject coverage.</p>
        </header>
        {entries?.length ? (
          <>
            <div className={styles.chart}>
              <div className={styles.ring}>
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  {entries.map(({ key, color, count, label }, i) => {
                    const offset = entries.slice(0, i).reduce((sum, item) => sum + item.count, 0);
                    const share = 100 * count / readyResources;
                    const gap = entries.length > 1 ? Math.min(0.7, share / 5) : 0;
                    return (
                      <circle key={key} cx="60" cy="60" r="48" pathLength="100"
                        data-format={color} data-dim={!!selected && selected.key !== key}
                        strokeDasharray={`${share - gap} ${100 - share + gap}`}
                        strokeDashoffset={-100 * offset / readyResources}
                        transform="rotate(-90 60 60)" onClick={() => toggle(key)}>
                        <title>{label} · {count}</title>
                      </circle>
                    );
                  })}
                </svg>
                <div aria-live="polite">
                  <strong>{number.format(total)}</strong>
                  <span>{selected?.label ?? "Ready resources"}</span>
                </div>
              </div>
              <div className={styles.formats} role="group" aria-label="Filter by resource format">
                {entries.map(entry => (
                  <button key={entry.key} aria-pressed={selected?.key === entry.key}
                    onClick={() => toggle(entry.key)} data-format={entry.color}>
                    <span className={styles.swatch} />
                    {entry.label}
                    <strong>{number.format(entry.count)}</strong>
                    <span>{formatShare(entry.count, readyResources)}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.detail}>
              {canBrowse ? (
                <Link href={{ pathname: "/browse", query: queryType }}>
                  {selected ? "Browse " + selected.label.toLowerCase() : "Browse all resources"}
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              ) : <p>No Vault filter for this format.</p>}
              {selected && <button onClick={() => setSelectedKey("")}>All formats <X /></button>}
            </div>
          </>
        ) : (
          <div className={styles.empty}>
            {entries ? <Layers aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
            <h3>{entries ? "No ready resources" : "Format breakdown unavailable"}</h3>
            <p>{entries ? "Formats appear when resources are ready." : "Refresh the overview to try again."}</p>
          </div>
        )}
      </section>
      {readyResources > 0 && !!subjects?.length && (
        <section className={styles.section} aria-labelledby="subject-chart-title">
          <header className={styles.header}>
            <h2 id="subject-chart-title">Resources by subject</h2>
            <p role="status">{selected?.label ?? "All formats"} · Share of {number.format(total)} ready {total === 1 ? "resource" : "resources"}</p>
          </header>
          <div className={styles.filters}>
            <label>
              <Search aria-hidden="true" />
              <input type="search" aria-label="Search subjects" placeholder="Subject or course code"
                value={query} onChange={event => setQuery(event.target.value)} />
            </label>
            <button onClick={() => setLeastFirst(!leastFirst)}>
              <ArrowDownWideNarrow aria-hidden="true" />
              {leastFirst ? "Fewest first" : "Most first"}
            </button>
          </div>
          <span className="sr-only" role="status">{filtered.length} matching subjects</span>
          <ul className={styles.bars} aria-label="Subject counts">
            {filtered.map(row => {
              const upload = !row.count;
              return (
                <li key={row.id}>
                  <Link href={{
                    pathname: upload ? "/upload" : "/browse",
                    query: { subject: row.id, ...(!upload ? queryType : {}) },
                  }} aria-label={`${upload ? "Upload for" : "Browse"} ${row.name}, ${row.count} ${selected?.label ?? "ready resources"}`}>
                    <span>{row.name}{upload && <small> · Upload</small>}</span>
                    <strong>{number.format(row.count)}</strong>
                    {upload ? <Upload aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}
                    <div className={styles.track} data-format={selected?.color}>
                      <div style={{ width: formatShareWidth(row.count, total) }} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {!filtered.length && (
            <div className={styles.detail}>
              <p>No matching subjects.</p>
              <button onClick={() => setQuery("")}>Clear search</button>
            </div>
          )}
          {unassigned > 0 && <p className={styles.note}>{unassigned} without a listed subject</p>}
        </section>
      )}
    </>
  );
}

function formatShareWidth(count: number, total: number) {
  return total ? Math.min(100, 100 * count / total) + "%" : "0%";
}
