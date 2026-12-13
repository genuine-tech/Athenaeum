import { compareEditions } from "../lib/catalogue-comparison.mjs";
import { readFile } from "node:fs/promises";

export function compareCatalog(catalog, expected) {
  const rows = compareEditions(catalog, expected);
  const missing = rows.filter(row => row.status === "missing").length;
  const changed = rows.filter(row => row.status === "changed").length;
  let copies = 0, available = 0;
  for (const book of catalog) {
    if (!Number.isSafeInteger(book.total) || !Number.isSafeInteger(book.available) ||
        book.available < 0 || book.available > book.total)
      throw new Error("invalid_catalog");
    copies += book.total;
    available += book.available;
  }
  return { state: missing || changed ? "drift" : "verified", titles: catalog.length,
    expected: expected.length, missing, changed, stock: copies, available };
}

export async function auditCatalog(db) {
  const source = new URL("../supabase/library/open-books.json", import.meta.url);
  const expected = JSON.parse(await readFile(source, "utf8"));
  // A null reader returns aggregate stock without matching any account.
  const { data, error } = await db.rpc("library_snapshot", { p_reader: null })
    .abortSignal(AbortSignal.timeout(20000));
  if (error) throw new Error("database_unavailable");
  return compareCatalog(data?.catalog, expected);
}
