import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const [command, ...args] = process.argv.slice(2);
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function rows(query) {
  const { data, error } = await query.abortSignal(AbortSignal.timeout(20000));
  if (error) throw new Error("Library request failed (" + error.code + "). Check the migration and record identifiers.");
  return data;
}

async function importOnline() {
  const books = JSON.parse(await readFile(new URL("../supabase/library/open-books.json", import.meta.url), "utf8"));
  const subjects = await rows(db.from("subjects").select("code"));
  const valid = new Set(subjects.map(row => row.code));
  for (const book of books) {
    const url = new URL(book.read_url);
    if (url.protocol !== "https:" || url.username || url.password || !valid.has(book.course_code)) {
      throw new Error("Invalid link or unknown subject for " + book.title);
    }
  }
  const added = await rows(db.from("library_books")
    .upsert(books, { onConflict: "read_url", ignoreDuplicates: true }).select("id"));
  console.log("New online titles:", added.length, "of", books.length);
}

async function run() {
  if (command === "online" && !args.length) return importOnline();
  if (command === "list" && !args.length) {
    const books = await rows(db.from("library_books").select("id,title,course_code,isbn").order("title"));
    console.table(books);
    return;
  }
  if (command === "copy" && args.length === 2) {
    const [book_id, accession] = args;
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(book_id) ||
        !accession.trim() || accession !== accession.trim() || accession.length > 80)
      throw new Error("Expected title UUID and a copy accession of up to 80 characters.");
    // Never upsert physical inventory. A duplicate must leave existing loans intact.
    await rows(db.from("library_copies").insert({ book_id, accession }));
    console.log("Copy added:", accession);
    return;
  }
  throw new Error("Usage: node --env-file=.env.local scripts/library.mjs online | list | copy <book-id> <accession>");
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
