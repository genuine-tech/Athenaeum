import { CircleCheck, CircleDashed, FilePenLine } from "lucide-react";
import { fieldNames, type EditionReview } from "@/lib/edition-review";
import s from "./comparison.module.css";

const labels = {
  matched: { label: "Matched", Icon: CircleCheck },
  missing: { label: "Missing", Icon: CircleDashed },
  changed: { label: "Changed", Icon: FilePenLine },
};

export default function EditionRows({ rows }: Pick<EditionReview, "rows">) {
  return (
    <ul className={s.rows}>
      {rows.map(({ title, course, status, changes }, index) => {
        const { label, Icon } = labels[status];
        return (
          <li key={index}>
            <div className={s.line}>
              {course && <span className={s.course}>{course}</span>}
              <strong>{title}</strong>
              <span className={s.result} data-match={status === "matched"}>
                <Icon size={14} aria-hidden="true" />{label}
              </span>
            </div>
            {status === "missing" && <p>No catalogue entry matches the reference URL.</p>}
            {changes.length > 0 && (
              <table className={s.fields}>
                <caption className="sr-only">Differences for {title}</caption>
                <thead>
                  <tr><th scope="col">Field</th><th scope="col">Reference</th><th scope="col">Live catalogue</th></tr>
                </thead>
                <tbody>
                  {changes.map(({ field, reference, actual }) => (
                    <tr key={field}>
                      <th scope="row">{fieldNames[field]}</th>
                      <td><span aria-hidden="true">Reference</span>{reference || "Not set"}</td>
                      <td><span aria-hidden="true">Live catalogue</span>{actual || "Not set"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </li>
        );
      })}
    </ul>
  );
}
