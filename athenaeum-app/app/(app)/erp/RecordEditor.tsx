import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, ClipboardPenLine, RotateCw } from "lucide-react";
import { campusToday } from "@/lib/attendance-register";
import { campusRequest } from "@/lib/campus-request";
import { recordInput, type Fields, type Kind, type Register } from "@/lib/record-editor";
import RecordFields, { CourseOptions, rowTitle } from "./RecordFields";
import s from "./record-editor.module.css";

const labels = { grades: "course results", notices: "campus notices", timetable: "weekly classes", attendance: "attendance" };
type Props = { kind: Kind; account: string; onSaved?: () => void };

export default function RecordEditor(props: Props) {
  const [open, setOpen] = useState<boolean | null>(null);
  const [revision, setRevision] = useState(0);
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState(campusToday);
  const [receipt, setReceipt] = useState("");
  function reload(message = "") {
    setReceipt(message);
    setRevision(r => r + 1);
  }
  return <section className={s.panel}>
    <button className={s.toggle} type="button" aria-expanded={!!open} onClick={() => setOpen(!open)}>
      <ClipboardPenLine size={19} aria-hidden="true" />
      {props.kind === "attendance" ? "Correct attendance" : "Manage " + labels[props.kind]}
      <ChevronDown size={18} aria-hidden="true" />
    </button>
    <div hidden={!open}>
      {receipt && <p role="status" className={s.receipt}>{receipt}</p>}
      {open !== null && <Editor key={revision} {...props} subject={subject} date={date}
        changeSubject={id => { setSubject(id); reload(); }}
        changeDate={d => { setDate(d); reload(); }}
        reload={reload} />}
    </div>
  </section>;
}

function Editor({ kind, account, subject, date, changeSubject, changeDate, reload, onSaved }: Props & {
  subject: string; date: string; changeSubject: (id: string) => void; changeDate: (d: string) => void;
  reload: (message?: string) => void;
}) {
  const [data, setData] = useState<Register>();
  const [selected, select] = useState("");
  const [error, setError] = useState("");
  const [confirmed, confirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftId] = useState(() => crypto.randomUUID());
  const scoped = kind === "attendance" || kind === "grades";
  const row = data?.rows.find(r => r.id === selected);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ kind, subject, date });
    void campusRequest(`/api/erp/records?${query}`, account, { signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (response.ok) setData(result);
        else setError(result.error || "Could not load the register.");
      }).catch(() => {
        if (!controller.signal.aborted) setError("Could not load the register.");
      });
    return () => controller.abort();
  }, [account, kind, subject, date]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !data || !confirmed || !selected) return;
    const values = new FormData(event.currentTarget);
    const fields: Fields = {};
    values.forEach((v, key) => { fields[key] = String(v); });
    if (kind === "notices") fields.urgent = values.has("urgent");
    if (kind === "grades") {
      fields.subject_id = subject;
      if (row) fields.student_id = row.student_id;
      for (const key of ["internal_marks", "end_term_marks", "credits"]) fields[key] = Number(fields[key]);
    }
    if (kind === "timetable" && row) fields.subject_id = row.subject_id;
    const input = recordInput({ kind, id: row?.id ?? draftId, revision: row?.revision ?? 0, fields });
    if (!input) return setError("Check the required fields, marks and time range.");
    setBusy(true);
    setError("");
    try {
      const response = await campusRequest("/api/erp/records", account, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
      });
      const result = await response.json();
      if (!response.ok) return setError(result.error || "Unable to save.");
      reload("Saved · " + rowTitle(data, kind, { ...row, ...input.fields, ...result }));
      onSaved?.();
    } catch {
      setError("Save could not be confirmed. Reload to check the register.");
    } finally {
      setBusy(false);
    }
  }

  const ready = !scoped || Boolean(subject);
  const canAdd = kind !== "attendance" && (kind !== "grades" ||
    data?.students.some(student => !data.rows.some(r => r.student_id === student.id)));
  return <div className={s.body}>
    <div className={s.tools}>
      <span>Faculty register</span>
      <button type="button" disabled={busy} onClick={() => reload()}><RotateCw size={14} /> Reload</button>
    </div>
    {!data && !error && <p role="status">Opening records…</p>}
    {data && <form onSubmit={save}>
      <fieldset disabled={busy}>
        {scoped && <label>Course<select value={subject} onChange={e => changeSubject(e.target.value)}>
          <CourseOptions data={data} />
        </select></label>}
        {kind === "attendance" && <label>Class date<input type="date" max={campusToday()} value={date}
          onChange={e => { if (e.target.value && e.target.validity.valid) changeDate(e.target.value); }} /></label>}
        {ready && (canAdd || data.rows.length > 0) && <label>Record
          <select required value={selected} onChange={e => { select(e.target.value); confirm(false); setError(""); }}>
            <option value="">Choose a record</option>
            {canAdd && <option value="new">+ Add new</option>}
            {data.rows.map(r => <option key={r.id} value={r.id}>{rowTitle(data, kind, r)}</option>)}
          </select>
        </label>}
        {ready && !canAdd && !data.rows.length && <p>{kind === "grades"
          ? "No students match this department and semester." : "No roll call was saved for this class date."}</p>}
      </fieldset>
      {selected && <fieldset key={selected} disabled={busy} className={s.edit} onChange={event => {
        if (event.target.getAttribute("name") !== "confirm") {
          confirm(false);
          setError("");
        }
      }}>
        <RecordFields data={data} kind={kind} row={row} />
        <label><input required type="checkbox" name="confirm" checked={confirmed} onChange={e => confirm(e.target.checked)} /> Confirm these changes for {kind === "notices"
          ? "all campus accounts" : kind === "timetable" ? "this course cohort" : "the selected student"}</label>
        <button type="submit" disabled={!confirmed} className={s.submit}>{busy ? "Saving…" : row ? "Save changes" : "Publish record"}</button>
      </fieldset>}
    </form>}
    {error && <p role="alert" className={s.error}>{error}</p>}
  </div>;
}
