import Link from "next/link";
import { readTimeRange } from "@/lib/academic-records";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  LibraryBig,
  MapPin,
  UserRound,
} from "lucide-react";
import styles from "./timetable.module.css";

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export type TimetableDayName = (typeof days)[number];

type TimetableSlot = {
  time?: string | null;
  code: string;
  subject: string;
  room: string;
  faculty: string;
  type: string;
};

export type TimetableDay = {
  day: string;
  slots: TimetableSlot[];
};

export default function Timetable({
  timetable,
  selected,
  onDayChange,
}: {
  timetable: TimetableDay[];
  selected: TimetableDayName;
  onDayChange: (day: TimetableDayName) => void;
}) {
  const counts = new Map(timetable.map(({ day, slots }) => [day, slots.length]));
  const slots = timetable.find((day) => day.day === selected)?.slots ?? [];
  const sessions = slots
    .map((slot) => ({ slot, time: readTimeRange(slot.time) }))
    .sort((a, b) =>
      (a.time?.start ?? "99:99").localeCompare(b.time?.start ?? "99:99"),
    );

  return (
    <div className={styles.timetable}>
      <div className={styles.days} role="group" aria-label="Timetable day">
        {days.map((day) => (
          <button
            key={day}
            type="button"
            aria-label={day}
            aria-describedby={`sessions-${day}`}
            aria-pressed={selected === day}
            aria-controls="timetable-agenda"
            onClick={() => onDayChange(day)}
          >
            {day}
            <span id={`sessions-${day}`}>
              {counts.get(day)
                ? `${counts.get(day)} ${counts.get(day) === 1 ? "session" : "sessions"}`
                : "No classes"}
            </span>
          </button>
        ))}
      </div>

      <section
        id="timetable-agenda"
        className={styles.agenda}
        aria-labelledby="timetable-day-heading"
      >
        <header className={styles.agendaHeader}>
          <div className={styles.agendaTitle}>
            <CalendarDays aria-hidden="true" />
            <h3 id="timetable-day-heading">{selected}</h3>
          </div>
          {sessions.length > 0 && (
            <p className={styles.count}>
              {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
            </p>
          )}
        </header>

        <p className="sr-only" role="status">
          {sessions.length > 0
            ? `${selected}, ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}.`
            : `No sessions listed for ${selected}.`}
        </p>

        {sessions.length === 0 ? (
          <p className={styles.empty}>No sessions listed for {selected}.</p>
        ) : (
          <ol className={styles.sessions} role="list">
            {sessions.map(({ slot, time }, index) => (
              <li
                key={`${slot.code}-${slot.time}-${slot.room}-${index}`}
                className={styles.session}
              >
                <div className={styles.timeBand}>
                  {time ? (
                    <>
                      <time className={styles.start} dateTime={time.start}>
                        {time.start}
                      </time>
                      <span className={styles.end}>
                        to <time dateTime={time.end}>{time.end}</time>
                      </span>
                    </>
                  ) : (
                    <span className={styles.unset}>
                      {slot.time?.trim() || "Time not set"}
                    </span>
                  )}
                </div>
                <div className={styles.sessionInfo}>
                  <div className={styles.tags}>
                    {slot.code && (
                      <span className={styles.code}>{slot.code}</span>
                    )}
                    {slot.type && (
                      <span className={styles.kind}>{slot.type}</span>
                    )}
                  </div>
                  <h4>{slot.subject}</h4>
                  <div className={styles.metadata}>
                    {slot.room && (
                      <span>
                        <MapPin aria-hidden="true" />
                        <span className="sr-only">Room </span>
                        {slot.room}
                      </span>
                    )}
                    {slot.faculty && (
                      <span>
                        <UserRound aria-hidden="true" />
                        <span className="sr-only">Instructor </span>
                        {slot.faculty}
                      </span>
                    )}
                  </div>
                </div>
                <div className={styles.resources}>
                  {slot.code?.trim() && (
                    <a
                      className={styles.notes}
                      href={`#library?course=${encodeURIComponent(slot.code.trim())}`}
                    >
                      <LibraryBig aria-hidden="true" />
                      Find books<span className="sr-only"> for {slot.subject}</span>
                    </a>
                  )}
                  <Link
                    className={styles.notes}
                    href={{
                      pathname: "/browse",
                      query: { search: slot.subject },
                    }}
                  >
                    <BookOpen aria-hidden="true" />
                    Find notes<span className="sr-only"> for {slot.subject}</span>
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
