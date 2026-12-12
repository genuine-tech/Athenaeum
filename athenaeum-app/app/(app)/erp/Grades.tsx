import { ChartNoAxesCombined, GraduationCap } from "lucide-react";
import styles from "./grades.module.css";

type CourseResult = {
  id?: string;
  code: string;
  subject: string;
  internal: number | "—";
  endTerm: number | "—";
  total: number | "—";
  grade: string;
  credits: number | "—";
  status: string;
};

export type GradeRecords = {
  cgpa: number;
  totalCreditsEarned: number;
  degreeCreditsRequired?: number;
  currentSemester: number;
  semesters: { semester: number; sgpa: number; credits: number }[];
  currentMarksheet: CourseResult[];
};

const gradeScale = 10;

function validGrade(score: number) {
  return Number.isFinite(score) && score >= 0 && score <= gradeScale;
}

function creditCount(value: number | undefined, minimum = 0) {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= minimum
    ? value
    : null;
}

function GradesSummary({
  cgpa,
  earned,
  required,
  semester,
}: {
  cgpa: number | null;
  earned: number | null;
  required: number | null;
  semester: number | null;
}) {
  return (
    <dl className={styles.summary}>
      <div className={styles.lead}>
        <dt>
          <GraduationCap aria-hidden="true" /> Cumulative GPA
        </dt>
        <dd>
          {cgpa?.toFixed(2) ?? "—"} <span> / {gradeScale}</span>
        </dd>
      </div>
      <div>
        <dt>Credits earned</dt>
        <dd>
          {earned ?? "—"}
          {required !== null && <span> / {required}</span>}
          {required !== null && earned !== null && (
            <progress
              className={styles.credits}
              max={required}
              value={Math.min(earned, required)}
              aria-label="Degree credits earned"
            />
          )}
        </dd>
      </div>
      <div>
        <dt>Current semester</dt>
        <dd>{semester ?? "—"}</dd>
      </div>
    </dl>
  );
}

function SemesterHistory({ records }: { records: GradeRecords["semesters"] }) {
  const semesters = [...records].sort((a, b) => a.semester - b.semester);

  return (
    <section className={styles.panel} aria-labelledby="sgpa-heading">
      <header className={styles.panelHeader}>
        <h3 id="sgpa-heading">Semester SGPA</h3>
        {semesters.length > 0 && <p>{gradeScale}-point scale</p>}
      </header>
      {semesters.length === 0 ? (
        <p className={styles.empty}>No semester results have been recorded.</p>
      ) : (
        <ol className={styles.semesters} role="list">
          {semesters.map((record) => {
            const score = validGrade(record.sgpa) ? record.sgpa : null;
            return (
              <li key={record.semester}>
                <span>Semester {record.semester}</span>
                <span className={styles.bar} aria-hidden="true">
                  <span
                    style={{ width: `${((score ?? 0) / gradeScale) * 100}%` }}
                  />
                </span>
                <strong>{score?.toFixed(2) ?? "—"}</strong>
                <span className={styles.semesterCredits}>
                  {record.credits} cr<span className="sr-only">edits</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function PublishedResults({ sheets }: {
  sheets: { semester: number; rows: CourseResult[] }[];
}) {
  return (
    <div className={styles.grades}>
      {sheets.length ? sheets.map(sheet => <Marksheet key={sheet.semester} {...sheet} />)
        : <p className={styles.empty}>No results have been published for your account yet.</p>}
    </div>
  );
}

function Marksheet({
  rows,
  semester,
}: {
  rows: CourseResult[];
  semester: number | null;
}) {
  return (
    <section className={styles.panel} aria-labelledby={`marksheet-${semester}`}>
      <header className={styles.panelHeader}>
        <h3 id={`marksheet-${semester}`}>
          {semester === null
            ? "Current marksheet"
            : `Semester ${semester} marksheet`}
        </h3>
        {rows.length > 0 && (
          <p>
            {rows.length} {rows.length === 1 ? "course" : "courses"}
          </p>
        )}
      </header>
      {rows.length === 0 ? (
        <p className={styles.empty}>
          No course results are available for this semester.
        </p>
      ) : (
        <table
          className={styles.marksheet}
          aria-labelledby={`marksheet-${semester}`}
          role="table"
        >
          <thead role="rowgroup">
            <tr role="row">
              <th
                scope="col"
                className={styles.courseColumn}
                role="columnheader"
              >
                Course
              </th>
              <th scope="col" role="columnheader">
                Internal / 30
              </th>
              <th scope="col" role="columnheader">
                End-term / 70
              </th>
              <th scope="col" role="columnheader">
                Total / 100
              </th>
              <th scope="col" role="columnheader">
                Grade
              </th>
              <th scope="col" role="columnheader">
                Credits
              </th>
              <th
                scope="col"
                className={styles.resultColumn}
                role="columnheader"
              >
                Result
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => (
              <tr key={row.id ?? row.code} role="row">
                <th scope="row" className={styles.course} role="rowheader">
                  <span>{row.code}</span>
                  <strong>{row.subject}</strong>
                </th>
                <td role="cell">
                  <span className={styles.cellLabel} aria-hidden="true">
                    Internal / 30
                  </span>
                  {row.internal}
                </td>
                <td role="cell">
                  <span className={styles.cellLabel} aria-hidden="true">
                    End-term / 70
                  </span>
                  {row.endTerm}
                </td>
                <td role="cell" className={styles.total}>
                  <span className={styles.cellLabel} aria-hidden="true">
                    Total / 100
                  </span>
                  {row.total}
                </td>
                <td role="cell">
                  <span className={styles.cellLabel} aria-hidden="true">
                    Grade
                  </span>
                  <span className={styles.grade}>{row.grade}</span>
                </td>
                <td role="cell">
                  <span className={styles.cellLabel} aria-hidden="true">
                    Credits
                  </span>
                  {row.credits}
                </td>
                <td role="cell">
                  <span className={styles.cellLabel} aria-hidden="true">
                    Result
                  </span>
                  <span
                    className={styles.result}
                    data-passed={row.status.trim().toLowerCase() === "passed"}
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function TargetPlanner({
  cgpa,
  earned,
  required,
  target,
  onTargetChange,
}: {
  cgpa: number | null;
  earned: number | null;
  required: number | null;
  target: number;
  onTargetChange: (target: number) => void;
}) {
  const remaining =
    required !== null && earned !== null ? required - earned : null;
  const earnedPoints = cgpa !== null && earned !== null ? cgpa * earned : null;
  const estimate =
    remaining !== null &&
    remaining > 0 &&
    earnedPoints !== null &&
    required !== null
      ? {
          needed: Math.max(0, (target * required - earnedPoints) / remaining),
          ceiling: (earnedPoints + gradeScale * remaining) / required,
          remaining,
        }
      : null;

  // The displayed minimum must round upward to the next hundredth.
  const minimumAverage = estimate
    ? Math.ceil((estimate.needed - 1e-9) * 100) / 100
    : null;

  return (
    <section className={styles.panel} aria-labelledby="planner-heading">
      <header className={styles.panelHeader}>
        <h3 id="planner-heading">CGPA target planner</h3>
        <ChartNoAxesCombined aria-hidden="true" />
      </header>
      {estimate ? (
        <div className={styles.planner}>
          <div className={styles.plannerControl}>
            <div className={styles.sliderLabel}>
              <label htmlFor="graduation-target">Target graduation CGPA</label>
              <span>{target.toFixed(1)}</span>
            </div>
            <input
              id="graduation-target"
              type="range"
              min={0}
              max={gradeScale}
              step={0.1}
              value={target}
              aria-valuetext={`${target.toFixed(1)} out of ${gradeScale}`}
              onChange={(event) =>
                onTargetChange(event.currentTarget.valueAsNumber)
              }
            />
            <div className={styles.scale} aria-hidden="true">
              <span>0</span>
              <span>{gradeScale}</span>
            </div>
            <p>Estimate uses the reported CGPA and the degree credit target.</p>
          </div>
          <div className={styles.projection} role="status">
            {estimate.needed > gradeScale + 1e-9 ? (
              <>
                <strong>Above the estimated maximum</strong>
                <p>
                  A {gradeScale.toFixed(1)} average across your remaining
                  credits would put you at about {estimate.ceiling.toFixed(2)}.
                </p>
              </>
            ) : minimumAverage === 0 ? (
              <>
                <strong>Target covered by completed credits</strong>
                <p>
                  Your completed credits already provide the grade points
                  required for this target.
                </p>
              </>
            ) : (
              <>
                <strong>{minimumAverage?.toFixed(2)} average needed</strong>
                <p>
                  Across {estimate.remaining} remaining{" "}
                  {estimate.remaining === 1 ? "credit" : "credits"}.
                </p>
              </>
            )}
          </div>
        </div>
      ) : (
        <p className={styles.empty}>
          {remaining !== null && remaining <= 0
            ? "Your recorded credits meet the degree credit target."
            : "An estimate needs a recorded CGPA, earned credits, and a degree credit target."}
        </p>
      )}
    </section>
  );
}

export default function Grades({
  records,
  target,
  onTargetChange,
}: {
  records: GradeRecords;
  target: number;
  onTargetChange: (target: number) => void;
}) {
  const cgpa = validGrade(records.cgpa) ? records.cgpa : null;
  const earned = creditCount(records.totalCreditsEarned);
  const required = creditCount(records.degreeCreditsRequired, 1);
  const semester = creditCount(records.currentSemester, 1);

  return (
    <div className={styles.grades}>
      <GradesSummary
        cgpa={cgpa}
        earned={earned}
        required={required}
        semester={semester}
      />
      <SemesterHistory records={records.semesters ?? []} />
      <Marksheet rows={records.currentMarksheet ?? []} semester={semester} />
      <TargetPlanner
        cgpa={cgpa}
        earned={earned}
        required={required}
        target={target}
        onTargetChange={onTargetChange}
      />
    </div>
  );
}
