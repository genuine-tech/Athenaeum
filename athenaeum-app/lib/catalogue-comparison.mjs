const fields = ["title", "authors", "category", "course_code"];

// URL is the edition identity used by the digital library. Matching by title
// would hide renamed editions and could merge different books.
export function compareEditions(catalog, expected) {
  if (!Array.isArray(catalog) || !Array.isArray(expected) || !expected.length)
    throw new Error("invalid_catalog");
  const links = new Map();
  for (const book of catalog) {
    if (!book || typeof book !== "object") throw new Error("invalid_catalog");
    if (book.read_url == null) continue;
    if (typeof book.read_url !== "string" || !book.read_url || links.has(book.read_url))
      throw new Error("invalid_catalog");
    links.set(book.read_url, book);
  }

  const seen = new Set();
  return expected.map(edition => {
    if (typeof edition?.read_url !== "string" || !edition.read_url || seen.has(edition.read_url))
      throw new Error("invalid_manifest");
    if (typeof edition.title !== "string" || !edition.title.trim() ||
        fields.some(field => edition[field] != null && typeof edition[field] !== "string"))
      throw new Error("invalid_manifest");
    seen.add(edition.read_url);
    const book = links.get(edition.read_url);
    const changes = [];
    if (book) {
      for (const field of fields) {
        const reference = edition[field] ?? null;
        const actual = book[field] ?? null;
        if (actual !== null && typeof actual !== "string") throw new Error("invalid_catalog");
        if (reference !== actual) changes.push({ field, reference, actual });
      }
    }
    return {
      title: edition.title, course: edition.course_code ?? null,
      status: !book ? "missing" : changes.length ? "changed" : "matched",
      changes,
    };
  });
}
