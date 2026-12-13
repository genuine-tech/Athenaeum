export const fieldNames = {
  title: "Title", authors: "Authors", category: "Category", course_code: "Course",
};

type Difference = {
  field: keyof typeof fieldNames;
  reference: string | null;
  actual: string | null;
};
type Edition = {
  title: string;
  course: string | null;
  status: "matched" | "changed" | "missing";
  changes: Difference[];
};

const priority = { missing: 0, changed: 1, matched: 2 };
const text = (value: unknown) => value === null || typeof value === "string";

function validDifference(diff: Difference) {
  return diff && typeof diff.field === "string" && Object.hasOwn(fieldNames, diff.field) && text(diff.reference) &&
    text(diff.actual) && diff.reference !== diff.actual;
}

function validEdition(row: Edition) {
  return row && typeof row.title === "string" && !!row.title.trim() && text(row.course) &&
    typeof row.status === "string" && Object.hasOwn(priority, row.status) && Array.isArray(row.changes) &&
    (row.status === "changed") === (row.changes.length > 0) && row.changes.every(validDifference);
}

export function editionReview(data: { checkedAt: string; editions: Edition[] }) {
  if (!data || typeof data.checkedAt !== "string" || !Number.isFinite(Date.parse(data.checkedAt)) ||
      !Array.isArray(data.editions) || !data.editions.length || !data.editions.every(validEdition))
    throw new Error("Invalid catalogue comparison");
  const rows = [...data.editions].sort((a, b) => priority[a.status] - priority[b.status]);
  const issues = rows.filter(row => row.status !== "matched").length;
  return { checkedAt: data.checkedAt, rows, issues };
}

export type EditionReview = ReturnType<typeof editionReview>;
