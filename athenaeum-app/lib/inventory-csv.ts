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
