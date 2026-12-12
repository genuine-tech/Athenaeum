import { createClient } from "@supabase/supabase-js";
import { documents, documentLimit } from "../lib/campus-document.ts";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } });

const result = await db.storage.listBuckets();
if (result.error) throw Error("Unable to inspect Storage.");
for (const { bucket: bucketName } of Object.values(documents)) {
  if (!result.data.some(bucket => bucket.id === bucketName)) {
    const { error } = await db.storage.createBucket(bucketName, {
      public: false,
      allowedMimeTypes: ["application/pdf"],
      fileSizeLimit: documentLimit,
    });
    if (error) throw Error("Unable to provision private document storage.");
  }

  // Do not change an existing bucket, its files or any access policies.
  const { data, error } = await db.storage.getBucket(bucketName);
  if (error || data.public !== false || Number(data.file_size_limit) !== documentLimit ||
      data.allowed_mime_types?.length !== 1 || data.allowed_mime_types[0] !== "application/pdf") {
    throw Error("Document storage does not match the required private PDF configuration.");
  }
  console.log(bucketName, "Private bucket verified (PDF, 4 MiB).");
}
