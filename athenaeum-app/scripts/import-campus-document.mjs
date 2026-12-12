// Administrator workstation only. Keep the manifest and PDF outside this repository.
import { createHash, randomUUID } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { campusDate, checkDocumentPdf, documentKind, documents, documentLimit, documentPath, documentStatus, validDocumentDate } from "../lib/campus-document.ts";

async function externalFile(filename, maxSize) {
  const path = await realpath(filename);
  const repo = await realpath(fileURLToPath(new URL("../../", import.meta.url)));
  const location = relative(repo, path);
  if (!isAbsolute(location) && !location.startsWith(".." + sep)) return null;
  const info = await stat(path);
  return info.isFile() && info.size <= maxSize ? path : null;
}

async function importDocument() {
  const [input, mode, ...rest] = process.argv.slice(2);
  if (!input || rest.length || (mode && mode !== "--replace")) {
    return "Expected one manifest path and optionally --replace.";
  }

  const manifest = await externalFile(input, 8192);
  if (!manifest) return "Use a small JSON manifest outside the repository.";
  const record = JSON.parse((await readFile(manifest, "utf8")).replace(/^\uFEFF/, ""));
  const kind = documentKind(record.kind);
  const { bucket: bucketName } = documents[kind];
  const path = documentPath(record.account);
  if (!validDocumentDate(record.expiry) || record.expiry < campusDate()) return "Invalid or past expiry.";
  const file = await externalFile(resolve(dirname(manifest), record.pdf), documentLimit);
  if (!file) return "Use a PDF outside the repository, no larger than 4 MiB.";
  const bytes = await readFile(file);
  if (!checkDocumentPdf(bytes)) return "The document is not a complete PDF.";

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await db.auth.admin.getUserById(record.account);
  if (error || !user?.email_confirmed_at || !user.email || user.email.toLowerCase() !== record.email?.trim().toLowerCase()) {
    return "The confirmed account and recipient email do not match.";
  }
  const bucket = await db.storage.getBucket(bucketName);
  if (bucket.error || bucket.data.public !== false) return "Private document storage is unavailable.";

  const files = db.storage.from(bucketName);
  const digest = createHash("sha256").update(bytes).digest("hex");
  const options = {
    contentType: "application/pdf", cacheControl: "0",
    metadata: { expiry: record.expiry, digest, revision: randomUUID() },
  };
  const saved = mode === "--replace"
    ? await files.update(path, bytes, options)
    : await files.upload(path, bytes, { ...options, upsert: false });
  if (saved.error) return "Import failed. Check storage and whether a document already exists.";
  const [copy, info] = await Promise.all([files.download(path), files.info(path)]);
  const stored = !info.error && documentStatus(info.data);
  if (!stored || stored.state !== "ready" || stored.bytes !== bytes.length ||
      stored.revision !== options.metadata.revision || stored.expiry !== record.expiry ||
      info.data.metadata?.digest !== digest || copy.error ||
      createHash("sha256").update(new Uint8Array(await copy.data.arrayBuffer())).digest("hex") !== digest) {
    return "File written but could not be verified. Check storage before retrying.";
  }
  console.log("Document imported and verified.");
}

try {
  const issue = await importDocument();
  if (issue) {
    console.error(issue);
    process.exitCode = 1;
  }
} catch {
  console.error("Could not import document. Check the manifest, PDF and server configuration.");
  process.exitCode = 1;
}
