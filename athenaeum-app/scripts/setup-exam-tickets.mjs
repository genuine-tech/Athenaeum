import { createClient } from "@supabase/supabase-js";
import { ticketBucket, ticketLimit } from "../lib/exam-ticket.ts";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } });

const result = await db.storage.listBuckets();
if (result.error) throw Error("Unable to inspect Storage.");
if (!result.data.some(bucket => bucket.id === ticketBucket)) {
  const { error } = await db.storage.createBucket(ticketBucket, {
    public: false,
    allowedMimeTypes: ["application/pdf"],
    fileSizeLimit: ticketLimit,
  });
  if (error) throw Error("Unable to provision private ticket storage.");
}

// Do not change an existing bucket, its files or any access policies.
const { data, error } = await db.storage.getBucket(ticketBucket);
if (error || data.public !== false || Number(data.file_size_limit) !== ticketLimit ||
    data.allowed_mime_types?.length !== 1 || data.allowed_mime_types[0] !== "application/pdf") {
  throw Error("Ticket storage does not match the required private PDF configuration.");
}
console.log("Private exam ticket bucket verified (PDF, 4 MiB).");
