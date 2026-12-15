import { useState } from "react";
import { ArrowDownRight, BookOpen, CalendarCheck, CircleAlert, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import styles from "./attendance.module.css";

import {
  attendanceReading,
  attendanceTarget,
  validCounts,
  type AttendanceReading,
  type CourseRecord,
} from "./attendance-math";

export function TargetBar({ reading }: { reading: AttendanceReading }) {
  return (
    <div className={styles.track} aria-hidden="true" data-below={reading.below}>
      <div className={styles.fill} style={{ width: `${reading.rate}%` }} />
      <span
        className={styles.marker}
        style={{ left: `${attendanceTarget}%` }}
      />
    </div>
  );
}

export function AttendanceStatus({ reading }: { reading: AttendanceReading }) {
  const { below } = reading;
  return (
    <span className={styles.status} data-below={below}>
      {below ? (
        <CircleAlert aria-hidden="true" />
      ) : (
        <CalendarCheck aria-hidden="true" />
      )}
      {below ? "Below target" : "Meets target"}
    </span>
  );
}

export default function AttendanceOverview({
  attended,
  total,
  subjects,
  onPlan,
}: {
  onPlan: (id: string, attend?: string) => void;
  attended: number;
  total: number;
  subjects: CourseRecord[];
}) {
  const [belowOnly, setBelowOnly] = useState(false);
  const overall = attendanceReading(attended, total);
  const complete = validCounts(attended, total);
  const courses = subjects.map((subject) => ({
    subject,
    reading: attendanceReading(subject.attended, subject.total),
  }));
  const below = courses.filter(({ reading }) => reading?.below === true);
  const recorded = courses.filter(({ reading }) => reading !== null);
  const visible = belowOnly ? below : courses;

  return (
    <div className={styles.overview}>
      <div className={styles.snapshot}>
        <section className={styles.summary} aria-labelledby="overall-attendance-heading">
          <div className={styles.summaryMain}>
            {overall && (
              <div className={styles.gauge} data-below={overall.below}>
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle cx="60" cy="60" r="54" />
                  <circle cx="60" cy="60" r="54" pathLength="100"
                    strokeDasharray={`${overall.rate} 100`} transform="rotate(-90 60 60)" />
                  <path d="M1 60H11" />
                </svg>
                <p className={styles.figure}>{overall.label}</p>
              </div>
            )}
            <div>
              <h2 id="overall-attendance-heading">Overall attendance</h2>
              {overall ? (
                <>
                  <p className={styles.target}>Target {attendanceTarget}%</p>
                  <AttendanceStatus reading={overall} />
                </>
              ) : (
                <p className={styles.noRate}>
                  {complete ? "No classes recorded" : "Attendance unavailable"}
                </p>
              )}
            </div>
          </div>
          <dl className={styles.totals}>
            <div>
              <dt>Attended</dt>
              <dd>{complete ? attended : "—"}</dd>
            </div>
            <div>
              <dt>Missed</dt>
              <dd>{complete ? total - attended : "—"}</dd>
            </div>
            <div>
              <dt>Classes held</dt>
              <dd>{complete ? total : "—"}</dd>
            </div>
          </dl>
        </section>
        <section className={styles.recovery} aria-labelledby="recovery-title">
          <h2 id="recovery-title">
            {below.length ? `Reach ${attendanceTarget}% attendance` : "Course targets"}
          </h2>
          {below.length ? (
            <>
              <p>Select a course to preview the consecutive classes you need.</p>
              <ul role="list">
                {below.map(({ subject, reading }) => {
                  if (!reading) return null;
                  const count = reading.classesNeeded;
                  return (
                    <li key={subject.id}>
                      <button type="button" onClick={() => onPlan(subject.id, String(count))}>
                        <span>
                          <strong>{subject.name}</strong>
                          <small>{subject.code && `${subject.code} · `}{reading.label} recorded</small>
                        </span>
                        <span className={styles.planLink}>
                          {count === BigInt(1) ? "1 class" : `${count} classes`}
                          <ArrowDownRight aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p>{recorded.length
              ? `${recorded.length} ${recorded.length === 1 ? "course meets" : "courses meet"} the ${attendanceTarget}% target.`
              : "Course targets will appear once classes are recorded."}</p>
          )}
        </section>
      </div>

      <section
        className={styles.courses}
        aria-labelledby="course-attendance-heading"
      >
        <header className={styles.courseHeader}>
          <div>
            <h2 id="course-attendance-heading">Attendance by course</h2>
            <p>{attendanceTarget}% target per course</p>
          </div>
          {subjects.length > 0 && (
            <div className={styles.filters} role="group" aria-label="Filter courses">
              <button type="button" aria-pressed={!belowOnly} onClick={() => setBelowOnly(false)}>
                All courses · {courses.length}
              </button>
              <button type="button" aria-pressed={belowOnly} onClick={() => setBelowOnly(true)}>
                Below target · {below.length}
              </button>
            </div>
          )}
        </header>
        <p className="sr-only" role="status">
          {visible.length} {visible.length === 1 ? "course" : "courses"}
          {belowOnly
            ? ` of ${courses.length}`
            : ` • ${below.length} below target`}
        </p>
        {visible.length ? (
          <ul className={styles.courseList} role="list">
            {visible.map(({ subject, reading }) => (
              <li className={styles.course} key={subject.id}>
                <div className={styles.courseName}>
                  {subject.code && <span>{subject.code}</span>}
                  <h3>{subject.name}</h3>
                </div>
                <div className={styles.courseMeasure}>
                  {reading === null ? (
                    <p>
                      {validCounts(subject.attended, subject.total)
                        ? "No classes recorded"
                        : "Attendance unavailable"}
                    </p>
                  ) : (
                    <>
                      <div className={styles.courseNumbers}>
                        <span>
                          {subject.attended} of {subject.total} attended
                        </span>
                        <strong>{reading.label}</strong>
                      </div>
                      <TargetBar reading={reading} />
                    </>
                  )}
                </div>
                <div className={styles.courseAction}>
                  {reading !== null && <AttendanceStatus reading={reading} />}
                  {validCounts(subject.attended, subject.total) && (
                    <button type="button" onClick={() => onPlan(subject.id)}>
                      <SlidersHorizontal aria-hidden="true" />
                      Plan<span className="sr-only"> for {subject.name}</span>
                    </button>
                  )}
                  <Link
                    href={{
                      pathname: "/browse",
                      query: { search: subject.name },
                    }}
                  >
                    <BookOpen aria-hidden="true" />
                    Find notes
                    <span className="sr-only"> for {subject.name}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>
            {belowOnly
              ? "No courses with recorded attendance are below target."
              : "No courses are listed."}
          </p>
        )}
      </section>
    </div>
  );
}
