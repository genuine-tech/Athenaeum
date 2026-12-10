import { useState } from "react";
import { BookOpen, CalendarCheck, CircleAlert } from "lucide-react";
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
}: {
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
  const visible = belowOnly ? below : courses;

  return (
    <div className={styles.overview}>
      <section
        className={styles.summary}
        aria-labelledby="overall-attendance-heading"
      >
        <div className={styles.summaryMain}>
          <div>
            <h2 id="overall-attendance-heading">Overall attendance</h2>
            {overall === null ? (
              <p className={styles.noRate}>
                {complete ? "No classes recorded" : "Attendance unavailable"}
              </p>
            ) : (
              <>
                <p className={styles.figure}>{overall.label}</p>
                <AttendanceStatus reading={overall} />
              </>
            )}
          </div>
          {overall !== null && (
            <div className={styles.goal}>
              <TargetBar reading={overall} />
              <div className={styles.scale}>
                <span aria-hidden="true">0%</span>
                <span>{attendanceTarget}% target</span>
                <span aria-hidden="true">100%</span>
              </div>
            </div>
          )}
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
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={belowOnly}
                onChange={(e) => setBelowOnly(e.currentTarget.checked)}
              />
              Below target only
            </label>
          )}
        </header>
        <p className={styles.result} role="status">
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
