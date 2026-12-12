import type { LibraryBook } from "./library";

export type StockEntry = Omit<LibraryBook, "id" | "available" | "total" | "read_url"> & {
  accession: string;
  line: number;
  book_id: string | null;
  action: "create" | "add" | "skip";
};

export type StockPlan = { revision: string; entries: StockEntry[] };
export type StockIssue = { line: number | null; problem: string };
export type StockDraft = {
  mode: "copies" | "csv";
  id: string;
  numbers: string;
  file: File | null;
};

export const emptyDraft: StockDraft = { mode: "copies", id: "", numbers: "", file: null };
export const inventoryTemplate = "accession,isbn,title,authors,category,course_code,call_no,rack\r\n";

export function inventoryTotals(entries: StockEntry[]) {
  const editions = new Set<string>();
  let copies = 0;
  for (const entry of entries) {
    if (entry.action === "create" && entry.isbn) editions.add(entry.isbn);
    if (entry.action !== "skip") copies++;
  }
  return { copies, editions: editions.size, skipped: entries.length - copies };
}

export function copyNumbersCsv(id: string, numbers: string) {
  const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
  return "book_id,accession\n" + numbers.split(/\r\n?|\n/).map(value =>
    value.trim() ? quote(id) + "," + quote(value.trim()) : ""
  ).join("\n");
}

// Manual entries have one implicit header. Preserve blank lines so the
// highlighted numbers still point to the actual lines in the text area.
export function displayIssue(issue: StockIssue, mode: StockDraft["mode"]) {
  if (mode === "csv") return issue;
  return {
    line: issue.line && issue.line > 1 ? issue.line - 1 : null,
    problem: issue.problem.replace(/line (\d+)/g, (_, line) => "line " + (Number(line) - 1)),
  };
}
