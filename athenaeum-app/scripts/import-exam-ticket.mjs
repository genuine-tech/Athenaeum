// Administrator workstation only. Keep the manifest and PDF outside this repository.
import { createHash, randomUUID } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { campusDate, checkTicketPdf, ticketBucket, ticketLimit, ticketPath, validTicketDate } from "../lib/exam-ticket.ts";

async function externalFile(filename, maxSize) {
  const path = await realpath(filename);
  const repo = await realpath(fileURLToPath(new URL("../../", import.meta.url)));
  const location = relative(repo, path);
  if (!isAbsolute(location) && !location.startsWith(".." + sep)) return null;
  const info = await stat(path);
  return info.isFile() && info.size <= maxSize ? path : null;
}

async function importTicket() {
  const [input, mode, ...rest] = process.argv.slice(2);
  if (!input || rest.length || (mode && mode !== "--replace")) {
    return "Expected one manifest path and optionally --replace.";
  }

  const manifest = await externalFile(input, 8192);
  if (!manifest) return "Use a small JSON manifest outside the repository.";
  const record = JSON.parse((await readFile(manifest, "utf8")).replace(/^\uFEFF/, ""));
  const path = ticketPath(record.account);
  if (!validTicketDate(record.expiry) || record.expiry < campusDate()) return "Invalid or past expiry.";
  const file = await externalFile(resolve(dirname(manifest), record.pdf), ticketLimit);
  if (!file) return "Use a PDF outside the repository, no larger than 4 MiB.";
  const bytes = await readFile(file);
  if (!checkTicketPdf(bytes)) return "The document is not a complete PDF.";

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await db.auth.admin.getUserById(record.account);
  if (error || !user?.email_confirmed_at || !user.email || user.email.toLowerCase() !== record.email?.trim().toLowerCase()) {
    return "The confirmed account and recipient email do not match.";
  }
  const bucket = await db.storage.getBucket(ticketBucket);
  if (bucket.error || bucket.data.public !== false) return "Private ticket storage is unavailable.";

  const files = db.storage.from(ticketBucket);
  const digest = createHash("sha256").update(bytes).digest("hex");
  const options = {
    contentType: "application/pdf", cacheControl: "0",
    metadata: { expiry: record.expiry, digest, revision: randomUUID() },
  };
  const saved = mode === "--replace"
    ? await files.update(path, bytes, options)
    : await files.upload(path, bytes, { ...options, upsert: false });
  if (saved.error) return "Import failed. Check storage and whether a ticket already exists.";
  const copy = await files.download(path);
  if (copy.error || createHash("sha256").update(new Uint8Array(await copy.data.arrayBuffer())).digest("hex") !== digest) {
    return "File written but could not be verified. Check storage before retrying.";
  }
  console.log("Ticket imported and verified.");
}

try {
  const issue = await importTicket();
  if (issue) {
    console.error(issue);
    process.exitCode = 1;
  }
} catch {
  console.error("Could not import ticket. Check the manifest, PDF and server configuration.");
  process.exitCode = 1;
}
