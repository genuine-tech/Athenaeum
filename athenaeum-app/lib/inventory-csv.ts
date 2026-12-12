import { parse } from "csv-parse/sync";

export const maxInventoryRows = 200;
export const maxInventoryBytes = 256 * 1024;
export type InventoryIssue = { line: number | null; problem: string };

const columns = ["accession", "book_id", "isbn", "title", "authors", "category", "course_code", "call_no", "rack"] as const;
type Column = typeof columns[number];
type RecordFields = Partial<Record<Column, string>>;
type CsvRow = { line: number; fields: RecordFields };
type CsvResult = { rows: CsvRow[]; issues: InventoryIssue[] };

function invalid(problem: string, line: number | null = null): CsvResult {
  return { rows: [], issues: [{ line, problem }] };
}

// Parse rows as arrays first. Duplicate and unknown headers must never silently
// replace a field or get passed along as a database column.
export function readInventoryCsv(text: string): CsvResult {
  if (Buffer.byteLength(text) > maxInventoryBytes) return invalid("Choose a CSV file up to 256 KB.");
  if (text.includes("\0")) return invalid("Save the spreadsheet as a UTF-8 CSV file.");
  let records: { record: string[]; info: { lines: number } }[];
  try {
    records = parse(text, {
      bom: true,
      info: true,
      trim: true,
      skip_empty_lines: true,
      relax_column_count: true,
      max_record_size: 4096,
      // Include one excess data row to detect over-limit files instead of truncating.
      to: maxInventoryRows + 2,
    }) as unknown as typeof records;
  } catch (error) {
    const detail = error as { lines?: number; code?: string };
    return invalid(detail.code === "CSV_MAX_RECORD_SIZE"
      ? "A row exceeds 4,096 characters. Shorten the fields."
      : "Check the quotation marks and commas in this CSV.", detail.lines ?? null);
  }

  if (records.length < 2) return invalid("Include a header and at least one copy.");
  if (records.length > maxInventoryRows + 1) return invalid("Split this file into batches of up to 200 copies.");
  const [header, ...data] = records;
  const names = header.record.map(field => field.trim().toLowerCase());
  if (new Set(names).size !== names.length)
    return invalid("Remove the duplicate column in the header.", header.info.lines);
  if (names.some(name => !columns.some(column => name === column)))
    return invalid("Use the template headers. Remove blank or unrecognized columns.", header.info.lines);
  if (!names.includes("accession") || (!names.includes("isbn") && !names.includes("book_id")))
    return invalid("Include accession and either isbn or book_id.", header.info.lines);

  const result: CsvResult = { rows: [], issues: [] };
  for (const { record, info } of data) {
    if (record.length !== names.length) {
      result.issues.push({ line: info.lines, problem: "Field count differs from the header. Quote fields that contain commas." });
    } else {
      const fields = Object.fromEntries(names.map((name, i) => [name, record[i].trim()]));
      result.rows.push({ line: info.lines, fields });
    }
  }
  return result;
}

type PrintEdition = {
  isbn: string;
  isbn10: string | null;
  title: string;
  authors: string;
  category: string;
  course_code: string | null;
  call_no: string | null;
  rack: string | null;
};
export type InventoryInput = { line: number; accession: string } & (
  | { book_id: string }
  | PrintEdition
);

// Store a single 13-digit key per edition. Match older catalogue records by
// the equivalent 10-digit key too, including a possible X check character.
function editionNumbers(value: string) {
  const code = value.replace(/[- ]/g, "").toUpperCase();
  const short = /^\d{9}[\dX]$/.test(code);
  if (!short && !/^97[89]\d{10}$/.test(code)) return null;

  const base = short ? "978" + code.slice(0, 9) : code.slice(0, 12);
  const check = [...base].reduce((total, n, i) => total + Number(n) * (i % 2 ? 3 : 1), 0);
  const isbn = base + ((10 - check % 10) % 10);
  let isbn10: string | null = null;
  if (base.startsWith("978")) {
    const digits = base.slice(3);
    const sum = [...digits].reduce((total, n, i) => total + Number(n) * (10 - i), 0);
    const last = (11 - sum % 11) % 11;
    isbn10 = digits + (last === 10 ? "X" : String(last));
  }
  if (code !== (short ? isbn10 : isbn)) return null;
  return { isbn, isbn10 };
}

const limits: Record<Column, number> = {
  accession: 80, book_id: 36, isbn: 32, title: 300, authors: 300,
  category: 100, course_code: 50, call_no: 80, rack: 120,
};
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function validateInventoryCsv(text: string) {
  const { rows, issues } = readInventoryCsv(text);
  const inputs: InventoryInput[] = [];
  const copies = new Map<string, number>();
  const editions = new Map<string, { line: number; details: string }>();

  for (const { line, fields } of rows) {
    const problem = (message: string) => issues.push({ line, problem: message });
    const { accession, book_id, isbn, title, authors, category, course_code, call_no, rack } = fields;
    for (const name of columns) {
      const value = fields[name] ?? "";
      if (value.length > limits[name]) problem("Shorten " + name + " to " + limits[name] + " characters.");
      if (/\p{Cc}/u.test(value)) problem("Remove line breaks or control characters in " + name + ".");
    }
    if (!accession) problem("Enter a copy number in accession.");
    else if (copies.has(accession)) problem("Copy number repeats line " + copies.get(accession) + ".");
    else copies.set(accession, line);

    if (book_id) {
      if (!uuid.test(book_id)) problem("Choose an existing catalogue title.");
      if (isbn || title || authors || category || course_code || call_no || rack)
        problem("For an existing book_id, supply only its copy number.");
      if (accession) inputs.push({ line, accession, book_id: book_id.toLowerCase() });
      continue;
    }

    const identity = editionNumbers(isbn ?? "");
    if (!identity) problem("Enter a valid ISBN-10 or ISBN-13, including the check digit.");
    const missing = (["title", "authors", "category"] as const).filter(field => !fields[field]);
    if (missing.length) problem("Missing " + missing.join(", ") + ".");
    if (!identity || !accession || !title || !authors || !category) continue;
    const edition: PrintEdition = {
      ...identity, title, authors, category, course_code: course_code || null,
      call_no: call_no || null, rack: rack || null,
    };
    const first = editions.get(identity.isbn);
    const details = JSON.stringify(edition);
    if (first && first.details !== details)
      problem("Use the same edition details as line " + first.line + " for this ISBN.");
    if (!first) editions.set(identity.isbn, { line, details });
    inputs.push({ line, accession, ...edition });
  }
  issues.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  return { inputs: issues.length ? [] : inputs, issues };
}

type BodyResult = { text: string } | { error: string; status: number };

// Count the stream as well as the advertised size. A length header can be
// missing, and a spreadsheet may be encoded as UTF-16 or contain split UTF-8.
export async function readInventoryBody(request: Request): Promise<BodyResult> {
  const media = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (media !== "text/csv") return { error: "Choose a CSV file.", status: 415 };
  const oversized = { error: "Choose a CSV file up to 256 KB.", status: 413 };
  if (Number(request.headers.get("content-length")) > maxInventoryBytes) return oversized;
  const reader = request.body?.getReader();
  if (!reader) return { error: "An inventory file is required.", status: 400 };
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxInventoryBytes) {
        await reader.cancel();
        return oversized;
      }
      text += decoder.decode(value, { stream: true });
    }
    return { text: text + decoder.decode() };
  } catch {
    return { error: "Couldn’t read the file. Save it as UTF-8 CSV and try again.", status: 400 };
  } finally {
    reader.releaseLock();
  }
}
