export const kinds = ["grades", "timetable", "notices", "attendance"] as const;
export type Kind = typeof kinds[number];
export const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const categories = ["exam", "placement", "academic", "holiday", "event", "general"];
export const marks = ["present", "absent", "late", "excused"];
export type Fields = Record<string, string | number | boolean | null>;
export type Row = Fields & { id: string; revision: number };
export type Cohort = { id: string; department: string | null; semester: number | null };
export type Register = {
  courses: (Cohort & { name: string; code: string | null })[];
  students: (Cohort & { full_name: string | null })[];
  rows: Row[];
};

export function isKind(value: unknown): value is Kind {
  return typeof value === "string" && kinds.some(k => k === value);
}

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
}

export function recordInput(input: unknown) {
  const { kind, id, revision, fields } = (input ?? {}) as {
    kind: unknown; id: unknown; revision: unknown; fields: Fields;
  };
  if (!isKind(kind) || !validId(id) || typeof revision !== "number" ||
      !Number.isSafeInteger(revision) || revision < 0 || !fields || typeof fields !== "object") return null;
  function text(key: string, limit: number) {
    const value = fields[key];
    if (typeof value !== "string" || !value.trim() || value.trim().length > limit) return "";
    return value.trim();
  }
  const result = (values: Fields) => ({ kind, id, revision, fields: values });
  if (kind === "notices") {
    const title = text("title", 160), content = text("content", 4000), category = text("category", 20);
    if (!title || !content || !categories.includes(category) || typeof fields.urgent !== "boolean") return null;
    return result({ title, content, category, urgent: fields.urgent });
  }
  if (kind === "attendance") {
    const status = text("status", 12);
    return revision && marks.includes(status) ? result({ status }) : null;
  }
  const { subject_id } = fields;
  if (!validId(subject_id)) return null;
  if (kind === "grades") {
    const { student_id, internal_marks, end_term_marks, credits } = fields;
    const grade = text("grade", 10);
    const score = (v: unknown, max: number) => typeof v === "number" &&
      v >= 0 && v <= max && /^\d+(\.\d{1,2})?$/.test(String(v));
    if (!validId(student_id) || !score(internal_marks, 30) || !score(end_term_marks, 70) ||
        typeof credits !== "number" || !Number.isInteger(credits) || credits < 0 || credits > 99 || !grade) return null;
    return result({ subject_id, student_id, internal_marks, end_term_marks, credits, grade });
  }
  const day_of_week = text("day_of_week", 10), room = text("room", 80), faculty_name = text("faculty_name", 100);
  const start_time = text("start_time", 5), end_time = text("end_time", 5);
  const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!weekdays.includes(day_of_week) || !room || !faculty_name || !clock.test(start_time) ||
      !clock.test(end_time) || start_time >= end_time) return null;
  return result({ subject_id, day_of_week, room, faculty_name, start_time, end_time });
}
