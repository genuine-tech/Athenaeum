import { readFile } from "node:fs/promises";

export function compareCatalog(catalog, expected) {
  if (!Array.isArray(catalog) || !Array.isArray(expected) || !expected.length)
    throw new Error("invalid_catalog");
  const links = new Map();
  let copies = 0, available = 0, missing = 0, changed = 0;
  for (const book of catalog) {
    if (!Number.isSafeInteger(book.total) || !Number.isSafeInteger(book.available) ||
        book.available < 0 || book.available > book.total || (book.read_url && links.has(book.read_url)))
      throw new Error("invalid_catalog");
    if (book.read_url) links.set(book.read_url, book);
    copies += book.total;
    available += book.available;
  }
  for (const edition of expected) {
    const book = links.get(edition.read_url);
    if (!book) missing++;
    else if (["title", "authors", "category", "course_code"].some(key => book[key] !== edition[key])) changed++;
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
