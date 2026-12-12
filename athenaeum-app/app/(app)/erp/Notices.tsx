import { useRef } from "react";
import {
  Building2,
  CalendarDays,
  ChevronDown,
  CircleAlert,
  Search,
} from "lucide-react";
import { recordDate } from "./recordUtils";
import styles from "./notices.module.css";

export type NoticeRecord = {
  id: string;
  title: string;
  category: string;
  urgent: boolean;
  date: string;
  department: string;
  summary: string;
};

export type NoticeFilters = {
  query: string;
  category: string;
  urgentOnly: boolean;
};

export const defaultNoticeFilters: NoticeFilters = {
  query: "",
  category: "",
  urgentOnly: false,
};

function categoryKey(value: string) {
  return value
    .normalize()
    .toLocaleLowerCase("en-IN")
    .replace(/[_\s-]+/g, " ")
    .trim();
}

function categoryText(value: string) {
  return value
    .split(" ")
    .map((word) => word.charAt(0).toLocaleUpperCase("en-IN") + word.slice(1))
    .join(" ");
}

export default function Notices({
  isDemo,
  records,
  filters,
  onFiltersChange,
}: {
  isDemo: boolean;
  records: NoticeRecord[];
  filters: NoticeFilters;
  onFiltersChange: (filters: NoticeFilters) => void;
}) {
  const search = useRef<HTMLInputElement>(null);

  if (!records.length) {
    return (
      <p className={styles.empty} role="status">
        No notices have been posted.
      </p>
    );
  }

  const words = filters.query
    .trim()
    .normalize()
    .toLocaleLowerCase("en-IN")
    .split(/\s+/)
    .filter(Boolean);
  const entries = records.map((notice) => ({
    notice,
    category: categoryKey(notice.category ?? ""),
    date: recordDate(notice.date),
  }));
  const categories = [
    ...new Set(entries.map((entry) => entry.category).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, "en-IN"));

  const matches = entries
    .filter(({ notice, category }) => {
      if (filters.category && filters.category !== category) return false;
      if (filters.urgentOnly && !notice.urgent) return false;
      const text = [notice.title, notice.summary, notice.department, category]
        .join(" ")
        .normalize()
        .toLocaleLowerCase("en-IN");
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) =>
      (b.date ? b.notice.date : "").localeCompare(a.date ? a.notice.date : ""),
    );

  const filtersOn = Boolean(
    words.length || filters.category || filters.urgentOnly,
  );

  return (
    <div className={styles.board}>
      <div className={styles.toolbar}>
        <p className={styles.caption}>{isDemo ? "Sample campus notices" : "Published campus notices"}</p>
        <div
          className={styles.filters}
          role="search"
          aria-label="Campus notices filters"
        >
          <label className={styles.field}>
            <span>Search notices</span>
            <span className={styles.search}>
              <Search aria-hidden="true" />
              <input
                ref={search}
                type="search"
                placeholder="Title, department or keyword"
                value={filters.query}
                onChange={(event) =>
                  onFiltersChange({
                    ...filters,
                    query: event.currentTarget.value,
                  })
                }
              />
            </span>
          </label>
          <label className={styles.field}>
            <span>Category</span>
            <span className={styles.select}>
              <select
                value={filters.category}
                onChange={(event) =>
                  onFiltersChange({
                    ...filters,
                    category: event.currentTarget.value,
                  })
                }
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {categoryText(category)}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </span>
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={filters.urgentOnly}
              onChange={(event) =>
                onFiltersChange({
                  ...filters,
                  urgentOnly: event.currentTarget.checked,
                })
              }
            />
            Urgent only
          </label>
        </div>
      </div>

      <div className={styles.resultBar}>
        <p role="status">
          {matches.length} {matches.length === 1 ? "notice" : "notices"}
          {filtersOn && ` of ${records.length}`}
        </p>
        {filtersOn && (
          <button
            type="button"
            onClick={() => {
              onFiltersChange(defaultNoticeFilters);
              search.current?.focus();
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {matches.length ? (
        <ol
          className={styles.list}
          role="list"
          aria-label="Notices by publication date"
        >
          {matches.map(({ notice, date, category }) => (
            <li
              className={styles.item}
              key={notice.id}
              data-urgent={notice.urgent}
            >
              <div className={styles.dateStamp}>
                <CalendarDays aria-hidden="true" />
                {date ? (
                  <time dateTime={notice.date}>
                    <span className="sr-only">Published {date.full}</span>
                    <strong aria-hidden="true">{date.day}</strong>
                    <span aria-hidden="true">{date.year}</span>
                  </time>
                ) : (
                  <span>{notice.date || "Date not recorded"}</span>
                )}
              </div>
              <article className={styles.notice}>
                {(category || notice.urgent) && (
                  <div className={styles.tags}>
                    {category && <span>{categoryText(category)}</span>}
                    {notice.urgent && (
                      <span className={styles.urgent}>
                        <CircleAlert aria-hidden="true" /> Marked urgent
                      </span>
                    )}
                  </div>
                )}
                <h3>{notice.title || "Untitled notice"}</h3>
                {notice.department && (
                  <p className={styles.department}>
                    <Building2 aria-hidden="true" />
                    <span>{notice.department}</span>
                  </p>
                )}
                {notice.summary && (
                  <p className={styles.summary}>{notice.summary}</p>
                )}
              </article>
            </li>
          ))}
        </ol>
      ) : (
        <div className={styles.empty}>
          <Search aria-hidden="true" />
          <p>No notices match your filters.</p>
        </div>
      )}
    </div>
  );
}
