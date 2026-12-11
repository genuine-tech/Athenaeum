import { maxBytes } from "@/lib/upload-file";

function resourceUrl(fileUrl: string, projectUrl: string) {
  const file = new URL(fileUrl);
  const project = new URL(projectUrl);
  const bucket = `${project.pathname.replace(/\/$/, "")}/storage/v1/object/public/resources/`;
  if (file.origin !== project.origin || file.username || file.password ||
      !file.pathname.startsWith(bucket) || file.pathname === bucket) {
    throw new Error("The upload is outside the configured resources bucket.");
  }
  return file;
}

export async function readUploadBytes(fileUrl: string, projectUrl: string) {
  const response = await fetch(resourceUrl(fileUrl, projectUrl), {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > maxBytes)
    throw new Error("The stored upload could not be read for classification.");

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maxBytes) {
        await reader.cancel();
        throw new Error("The stored upload exceeds the upload size limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (length === 0) throw new Error("The stored upload is empty.");
  return Buffer.concat(chunks, length);
}
