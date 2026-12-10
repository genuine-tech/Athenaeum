"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleAlert, Layers } from "lucide-react";
import { formatBreakdown, formatShare } from "./format-breakdown";
import styles from "./formats.module.css";

const number = new Intl.NumberFormat("en-IN");

export function ResourceFormats({
  readyResources,
  distribution,
}: {
  readyResources: number;
  distribution: Record<string, number>;
}) {
  const radioGroup = useId();
  const [selectedKey, setSelectedKey] = useState<string>();
  const entries = formatBreakdown(readyResources, distribution);
  const selected =
    entries?.find(({ key }) => key === selectedKey) ?? entries?.[0];

  return (
    <section
      className={styles.section}
      aria-labelledby="resource-formats-title"
    >
      <header className={styles.header}>
        <div>
          <h2 id="resource-formats-title">Resource formats</h2>
          <p>Share of ready resources by format.</p>
        </div>
        <p className={styles.total}>
          <strong>{number.format(readyResources)}</strong>
          <span>Ready resources</span>
        </p>
      </header>

      {entries && selected ? (
        <>
          <div className={styles.rail} aria-hidden="true">
            {entries.map(({ count, color, key }) => (
              <span
                key={key}
                data-format={color}
                data-selected={key === selected.key}
                style={{ flexGrow: count }}
              />
            ))}
          </div>

          <fieldset className={styles.formats}>
            <legend className="sr-only">Inspect a resource format</legend>
            <div
              className={`${styles.line} ${styles.columnNames}`}
              aria-hidden="true"
            >
              <span>Format</span>
              <span>Count</span>
              <span>Share</span>
            </div>
            {entries.map(({ key, color, label, count }) => (
              <label
                className={styles.line}
                data-selected={key === selected.key}
                key={key}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name={radioGroup}
                  value={key}
                  checked={key === selected.key}
                  onChange={() => setSelectedKey(key)}
                />
                <span className={styles.formatName}>
                  <span
                    className={styles.swatch}
                    data-format={color}
                    aria-hidden="true"
                  />{" "}
                  {label}
                </span>
                <span className={styles.formatCount}>
                  {number.format(count)}
                  <span className="sr-only">
                    {" "}
                    {count === 1 ? "resource" : "resources"}
                  </span>
                </span>
                <span className={styles.share}>
                  {formatShare(count, readyResources)}
                </span>
              </label>
            ))}
          </fieldset>

          {(selected.browseType || selected.key === "unclassified") && (
            <div className={styles.detail}>
              {selected.browseType ? (
                <Link
                  href={{
                    pathname: "/browse",
                    query: { type: selected.browseType },
                  }}
                >
                  Browse {selected.label} in the Vault{" "}
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              ) : (
                <p>No format was recorded for these ready resources.</p>
              )}
            </div>
          )}
        </>
      ) : (
        <div className={styles.empty}>
          {entries ? (
            <Layers aria-hidden="true" />
          ) : (
            <CircleAlert aria-hidden="true" />
          )}
          <h3>
            {entries ? "No ready resources" : "Format breakdown unavailable"}
          </h3>
          <p>
            {entries
              ? "Formats will appear when resources are ready to use."
              : "Refresh the overview to try again."}
          </p>
        </div>
      )}
    </section>
  );
}
