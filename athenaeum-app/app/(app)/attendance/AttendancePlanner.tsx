import { useState } from "react";
import { ChevronDown, Minus, Plus, RotateCcw } from "lucide-react";
import {
  attendanceReading,
  attendanceTarget,
  parsePlannedClasses,
  validCounts,
  type CourseRecord,
} from "./attendance-math";
import { AttendanceStatus, TargetBar } from "./AttendanceOverview";
import { plannerId, useAttendanceAnchor } from "./AttendanceJumpLink";
import styles from "./planner.module.css";

const integers = new Intl.NumberFormat("en-IN");

function ClassCount({
  id,
  label,
  value,
  count,
  setValue,
}: {
  id: string;
  label: string;
  value: string;
  count: number | null;
  setValue: (value: string) => void;
}) {
  const canDecrease = count !== null && count > 0;
  const canIncrease = count !== null && count < Number.MAX_SAFE_INTEGER;

  return (
    <div className={styles.countField}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.stepper}>
        <button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          aria-disabled={!canDecrease || undefined}
          onClick={() => {
            if (canDecrease) setValue(String(count - 1));
          }}
        >
          <Minus aria-hidden="true" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          type="text"
          value={value}
          aria-invalid={count === null || undefined}
          aria-describedby={count === null ? `${id}-error` : undefined}
          autoComplete="off"
          onChange={(event) => setValue(event.currentTarget.value)}
          onBlur={() => {
            if (!value.trim()) setValue("0");
          }}
        />
        <button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          aria-disabled={!canIncrease || undefined}
          onClick={() => {
            if (canIncrease) setValue(String(count + 1));
          }}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
      {count === null && (
        <p id={`${id}-error`} className={styles.fieldError}>
          Enter a whole number of zero or more.
        </p>
      )}
    </div>
  );
}

export default function AttendancePlanner({
  courses,
  initialCourse,
  initialAttend,
}: {
  initialCourse: string;
  initialAttend: string;
  courses: CourseRecord[];
}) {
  const [courseId, setCourseId] = useState(initialCourse);
  const [attendInput, setAttendInput] = useState(initialAttend);
  const [missInput, setMissInput] = useState("0");

  const course = courses.find((entry) => entry.id === courseId) ?? courses[0];
  useAttendanceAnchor(plannerId);

  if (!course) return null;

  const hasCounts = validCounts(course.attended, course.total);
  const baseline = attendanceReading(course.attended, course.total);
  const attend = parsePlannedClasses(attendInput);
  const miss = parsePlannedClasses(missInput);
  const inputsValid = attend !== null && miss !== null;
  const projectedAttended = course.attended + (attend ?? 0);
  const projectedTotal = course.total + (attend ?? 0) + (miss ?? 0);
  const projection =
    hasCounts && inputsValid
      ? attendanceReading(projectedAttended, projectedTotal)
      : null;
  const changed = attendInput !== "0" || missInput !== "0";

  let noProjection = "Enter a class count to see a projection.";
  if (!hasCounts) {
    noProjection =
      "This course has incomplete or inconsistent class counts. Choose another course to plan.";
  } else if (!inputsValid) {
    noProjection = "Correct the class counts to see a projection.";
  } else if (!validCounts(projectedAttended, projectedTotal)) {
    noProjection = "This scenario exceeds the supported class count.";
  }

  return (
    <section
      id={plannerId}
      tabIndex={-1}
      className={styles.planner}
      aria-labelledby="planner-heading"
    >
      <header className={styles.header}>
        <h2 id="planner-heading">Attendance planner</h2>
        <p>
          Try a scenario without changing your records. Your target is{" "}
          {attendanceTarget}%.
        </p>
      </header>
      <div className={styles.workspace}>
        <div className={styles.controls}>
          <label htmlFor="attendance-course">Course</label>
          <div className={styles.select}>
            <select
              id="attendance-course"
              value={course.id}
              onChange={(event) => {
                setCourseId(event.currentTarget.value);
                setAttendInput("0");
                setMissInput("0");
              }}
            >
              {courses.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.code ? `${entry.code} · ${entry.name}` : entry.name}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </div>
          {hasCounts && (
            <p className={styles.baseline}>
              {baseline ? (
                <>
                  <strong>{baseline.label} recorded</strong>
                  <span>
                    {integers.format(course.attended)} of{" "}
                    {integers.format(course.total)} attended
                  </span>
                </>
              ) : (
                "No classes recorded for this course yet."
              )}
            </p>
          )}
          {hasCounts && (
            <>
              <div className={styles.counts}>
                <ClassCount
                  id="planned-attend"
                  label="Classes to attend"
                  value={attendInput}
                  count={attend}
                  setValue={setAttendInput}
                />
                <ClassCount
                  id="planned-miss"
                  label="Classes to miss"
                  value={missInput}
                  count={miss}
                  setValue={setMissInput}
                />
              </div>
              <button
                type="button"
                className={styles.reset}
                aria-disabled={!changed || undefined}
                onClick={() => {
                  if (!changed) return;
                  setAttendInput("0");
                  setMissInput("0");
                }}
              >
                <RotateCcw aria-hidden="true" /> Reset scenario
              </button>
            </>
          )}
        </div>
        <div className={styles.outcome}>
          <h3>Projected attendance</h3>
          <div role="status" aria-atomic="true" className={styles.reading}>
            {hasCounts && projection ? (
              <>
                <p className={styles.number}>{projection.label}</p>
                <AttendanceStatus reading={projection} />
                <div className={styles.measure}>
                  <TargetBar reading={projection} />
                  <p>{attendanceTarget}% target</p>
                </div>
                <p className={styles.projectedCount}>
                  {integers.format(projectedAttended)} of{" "}
                  {integers.format(projectedTotal)} attended in this scenario
                </p>
                <p className={styles.guidance}>
                  {projection.below
                    ? projection.classesNeeded === BigInt(1)
                      ? `Attend the next class to reach ${attendanceTarget}% after this scenario.`
                      : `Attend the next ${integers.format(projection.classesNeeded)} consecutive classes to reach ${attendanceTarget}% after this scenario.`
                    : projection.additionalMisses === BigInt(0)
                      ? "One more absence after this scenario would take you below target."
                      : `Up to ${integers.format(projection.additionalMisses)} more ${projection.additionalMisses === BigInt(1) ? "absence" : "absences"} after this scenario would keep you at or above target.`}
                </p>
              </>
            ) : (
              <p className={styles.noProjection}>{noProjection}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
