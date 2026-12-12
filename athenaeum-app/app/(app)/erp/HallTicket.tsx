import Link from "next/link";
import { downloadText, recordDate } from "./recordUtils";
import {
  Armchair,
  Clock3,
  Download,
  MapPin,
  Printer,
  Ticket,
} from "lucide-react";
import styles from "./hall-ticket.module.css";

type ExamSlot = {
  code: string;
  subject: string;
  date: string;
  time: string;
  room: string;
  session: string;
  status: string;
};

export type HallTicketRecord = {
  examTitle: string;
  sessionName: string;
  rollNo: string;
  regNo: string;
  studentName: string;
  degree: string;
  department: string;
  semester: number;
  examCenter: string;
  seatNo: string;
  clearanceStatus: string;
  provostClearance: string;
  barcode: string;
  issueDate: string;
  schedule?: ExamSlot[];
  rules?: string[];
};

const sampleNotice =
  "For demonstration only. Exam entry requires a ticket issued by your university.";
function examDetails(exam: ExamSlot) {
  return [
    { label: "Date", value: recordDate(exam.date)?.full ?? exam.date },
    { label: "Time", value: exam.time },
    { label: "Room", value: exam.room },
    { label: "Session", value: exam.session },
    { label: "Status", value: exam.status },
  ];
}

function candidateDetails(record: HallTicketRecord) {
  return [
    { label: "Candidate", value: record.studentName },
    { label: "Roll number", value: record.rollNo },
    { label: "Registration number", value: record.regNo },
    {
      label: "Programme",
      value: [
        record.degree,
        record.department,
        record.semester ? `Semester ${record.semester}` : "",
      ]
        .filter(Boolean)
        .join(" / "),
    },
    { label: "Attendance clearance", value: record.clearanceStatus },
    { label: "Dues clearance", value: record.provostClearance },
    {
      label: "Issue date",
      value: recordDate(record.issueDate)?.full ?? record.issueDate,
    },
    { label: "Sample reference", value: record.barcode },
  ];
}

function downloadSample(record: HallTicketRecord, exams: ExamSlot[]) {
  const lines = [
    "SAMPLE HALL TICKET",
    sampleNotice,
    "",
    record.examTitle,
    record.sessionName,
    "",
    `Seat: ${record.seatNo || "Not listed"}`,
    `Exam centre: ${record.examCenter || "Not listed"}`,
    "",
    "EXAM SCHEDULE",
    ...(exams.length
      ? exams.flatMap((exam) => [
          `[${exam.code}] ${exam.subject}`,
          ...examDetails(exam).map(
            ({ label, value }) => `  ${label}: ${value || "Not listed"}`,
          ),
          "",
        ])
      : ["No exams listed.", ""]),
    "CANDIDATE DETAILS",
    ...candidateDetails(record).map(
      ({ label, value }) => `${label}: ${value || "Not listed"}`,
    ),
  ];

  if (record.rules?.length) {
    lines.push(
      "",
      "EXAM INSTRUCTIONS",
      ...record.rules.map((rule, index) => `${index + 1}. ${rule}`),
    );
  }

  downloadText("sample-hall-ticket.txt", lines);
}

export default function HallTicket({
  record,
}: {
  record?: HallTicketRecord | null;
}) {
  if (!record) {
    return (
      <div className={styles.empty} role="status">
        <Ticket aria-hidden="true" />
        <Link href="/auth?next=hall-ticket">Sign in to check your hall ticket</Link>
      </div>
    );
  }

  const exams = (record.schedule ?? [])
    .map((exam) => ({ exam, date: recordDate(exam.date) }))
    .sort((a, b) =>
      (a.date ? a.exam.date : "~").localeCompare(b.date ? b.exam.date : "~"),
    );
  const details = candidateDetails(record);
  const rules = record.rules ?? [];

  return (
    <div className={styles.hallTicket}>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          onClick={() =>
            downloadSample(
              record,
              exams.map(({ exam }) => exam),
            )
          }
        >
          <Download aria-hidden="true" /> Download text
        </button>
        <button
          type="button"
          className={styles.primary}
          onClick={() => window.print()}
        >
          <Printer aria-hidden="true" /> Print or save as PDF
        </button>
      </div>
      <article className={styles.ticket} aria-labelledby="exam-ticket-title">
        <header className={styles.head}>
          <div className={styles.sample}>
            <Ticket aria-hidden="true" /> Sample hall ticket
          </div>
          <h3 id="exam-ticket-title">
            {record.examTitle || "Examination hall ticket"}
          </h3>
          {record.sessionName && (
            <p className={styles.sessionName}>{record.sessionName}</p>
          )}
          <p className={styles.notice}>{sampleNotice}</p>
          <Link className="mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4 print:hidden" href="/auth?next=hall-ticket">
            Sign in to check your hall ticket
          </Link>
        </header>

        <dl className={styles.venue}>
          <div>
            <dt>
              <Armchair aria-hidden="true" /> Seat
            </dt>
            <dd>{record.seatNo || "Not listed"}</dd>
          </div>
          <div>
            <dt>
              <MapPin aria-hidden="true" /> Exam centre
            </dt>
            <dd>{record.examCenter || "Not listed"}</dd>
          </div>
        </dl>

        <section
          className={styles.section}
          aria-labelledby="exam-schedule-heading"
        >
          <h4 id="exam-schedule-heading">Exam schedule</h4>
          {exams.length ? (
            <ol className={styles.schedule} role="list">
              {exams.map(({ exam, date }, index) => (
                <li
                  key={`${exam.code}-${exam.date}-${index}`}
                  className={styles.exam}
                >
                  <div className={styles.date}>
                    {date ? (
                      <time dateTime={exam.date}>
                        <strong>{date.day}</strong>
                        <span>{date.year}</span>
                      </time>
                    ) : (
                      exam.date || "Date not listed"
                    )}
                  </div>
                  <div className={styles.examInfo}>
                    <div className={styles.examMeta}>
                      {exam.code && (
                        <span className={styles.code}>{exam.code}</span>
                      )}
                      {exam.status && (
                        <span className={styles.status}>{exam.status}</span>
                      )}
                    </div>
                    <h5>{exam.subject || "Subject not listed"}</h5>
                    <div className={styles.examFacts}>
                      <span>
                        <Clock3 aria-hidden="true" />
                        <span>
                          {exam.time || "Time not listed"}
                          {exam.session && <small> ({exam.session})</small>}
                        </span>
                      </span>
                      <span>
                        <MapPin aria-hidden="true" />
                        <span>
                          {exam.room ? `Room ${exam.room}` : "Room not listed"}
                        </span>
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.muted}>No exams listed.</p>
          )}
        </section>

        <section className={styles.section} aria-labelledby="candidate-heading">
          <h4 id="candidate-heading">Candidate details</h4>
          <dl className={styles.candidate}>
            {details.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || "Not listed"}</dd>
              </div>
            ))}
          </dl>
        </section>

        {rules.length > 0 && (
          <section
            className={styles.section}
            aria-labelledby="exam-instructions-heading"
          >
            <h4 id="exam-instructions-heading">Exam instructions</h4>
            <ol className={styles.rules}>
              {rules.map((rule, index) => (
                <li key={`${index}-${rule}`}>{rule}</li>
              ))}
            </ol>
          </section>
        )}
      </article>
    </div>
  );
}
