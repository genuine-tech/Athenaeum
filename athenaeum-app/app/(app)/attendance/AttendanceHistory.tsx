import { useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock3,
  MapPin,
  Search,
  Timer,
} from "lucide-react";
import { readTimeRange, recordDate } from "@/lib/academic-records";
import { historyId, useAttendanceAnchor } from "./AttendanceJumpLink";
import type { CourseRecord } from "./attendance-math";
import styles from "./history.module.css";

export type AttendanceLog = {
  id: string;
  date: string;
  slot: string;
  subject: string;
  status: string;
  room: string;
};

const statusIcons = {
  present: CircleCheck,
  absent: CircleX,
  late: Timer,
  excused: CircleMinus,
};

function normalize(value: string) {
  return value.trim().normalize().toLocaleLowerCase("en-IN");
}

function displayStatus(status: string) {
  return status
    .split(" ")
    .map((word) => word.charAt(0).toLocaleUpperCase("en-IN") + word.slice(1))
    .join(" ");
}

function RecordStatus({ status }: { status: string }) {
  const Icon = Object.hasOwn(statusIcons, status)
    ? statusIcons[status as keyof typeof statusIcons]
    : CircleMinus;
  return (
    <span className={styles.status} data-status={status}>
      <Icon aria-hidden="true" />
      {displayStatus(status)}
    </span>
  );
}

export default function AttendanceHistory({
  records,
  courses,
  isDemo,
}: {
  isDemo: boolean;
  records: AttendanceLog[];
  courses: CourseRecord[];
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useAttendanceAnchor(historyId);

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const courseCodes = new Map(
    courses.map((course) => [normalize(course.name), course.code]),
  );
  const entries = records.map((record) => {
    const result =
      normalize(record.status ?? "")
        .replace(/[_\s-]+/g, " ")
        .trim() || "not recorded";
    const date = recordDate(record.date);
    const time = readTimeRange(record.slot);
    const code = courseCodes.get(normalize(record.subject ?? ""));
    const searchText = normalize(
      [
        record.subject,
        code,
        record.room,
        record.date,
        date?.full,
        record.slot,
        result,
      ].join(" "),
    );

    return { record, result, date, time, code, searchText };
  });
  const statuses = [...new Set(entries.map((entry) => entry.result))].sort(
    (a, b) => a.localeCompare(b, "en-IN"),
  );
  const matches = entries
    .filter(
      (entry) =>
        (!status || entry.result === status) &&
        words.every((word) => entry.searchText.includes(word)),
    )
    .sort((a, b) => {
      const order = (b.date ? b.record.date : "").localeCompare(
        a.date ? a.record.date : "",
      );
      return (
        order ||
        (a.time?.start ?? "99:99").localeCompare(b.time?.start ?? "99:99")
      );
    });
  const days = new Map<string, typeof matches>();
  for (const entry of matches) {
    const day = entry.date ? entry.record.date : "";
    const group = days.get(day);
    if (group) group.push(entry);
    else days.set(day, [entry]);
  }

  const filtersOn = Boolean(words.length || status);

  return (
    <section
      id={historyId}
      tabIndex={-1}
      className={styles.history}
      aria-labelledby="attendance-history-heading"
    >
      <header className={styles.header}>
        <h2 id="attendance-history-heading">Attendance history</h2>
        <p>{isDemo ? "Sample class records" : "Your class records"}</p>
        {records.length > 0 && (
          <div
            className={styles.filters}
            role="search"
            aria-label="Attendance history filters"
          >
            <label className={styles.field}>
              <span>Search history</span>
              <span className={styles.control}>
                <Search aria-hidden="true" />
                <input
                  ref={input}
                  type="search"
                  placeholder="Course, room or date"
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                />
              </span>
            </label>
            <label className={styles.field}>
              <span>Status</span>
              <span className={styles.control}>
                <select
                  value={status}
                  onChange={(event) => setStatus(event.currentTarget.value)}
                >
                  <option value="">All statuses</option>
                  {statuses.map((item) => (
                    <option key={item} value={item}>
                      {displayStatus(item)}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
          </div>
        )}
      </header>

      {records.length > 0 && (
        <div className={styles.results}>
          <p role="status">
            {matches.length} {matches.length === 1 ? "class" : "classes"}
            {filtersOn && ` of ${records.length}`}
          </p>
          {filtersOn && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatus("");
                input.current?.focus();
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {days.size ? (
        <div>
          {[...days].map(([day, items]) => (
            <div className={styles.group} key={day}>
              <h3>
                <CalendarDays aria-hidden="true" />
                {items[0].date ? (
                  <time dateTime={day}>{items[0].date.full}</time>
                ) : (
                  "Date unavailable"
                )}
              </h3>
              <ul className={styles.list} role="list">
                {items.map(({ record, time, code, result }) => (
                  <li className={styles.entry} key={record.id}>
                    <div className={styles.entryTitle}>
                      {code && <span>{code}</span>}
                      <h4>{record.subject?.trim() || "Course not recorded"}</h4>
                    </div>
                    <div className={styles.details}>
                      <span>
                        <Clock3 aria-hidden="true" />
                        <span>
                          {time ? (
                            <>
                              <time dateTime={time.start}>{time.start}</time>
                              {" to "}
                              <time dateTime={time.end}>{time.end}</time>
                            </>
                          ) : (
                            record.slot?.trim() || "Time not recorded"
                          )}
                        </span>
                      </span>
                      <span>
                        <MapPin aria-hidden="true" />
                        <span>
                          {record.room?.trim() || "Room not recorded"}
                        </span>
                      </span>
                    </div>
                    <RecordStatus status={result} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <p className={styles.empty}>
          {records.length
            ? "No classes match your filters."
            : "No attendance history has been recorded."}
        </p>
      )}
    </section>
  );
}
