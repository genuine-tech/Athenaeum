import { open, stat } from "node:fs/promises";
import { maxInventoryBytes } from "../lib/inventory-csv.ts";

function decode(bytes) {
  if (!bytes.length) throw new Error("empty_source");
  if (bytes.length > maxInventoryBytes) throw new Error("source_too_large");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("invalid_encoding");
  }
}

export async function readExport(path) {
  if (!/\.csv$/i.test(path)) throw new Error("expected_csv_path");
  const handle = await open(path, "r");
  try {
    const before = await handle.stat();
    if (!before.isFile()) throw new Error("expected_regular_file");
    if (before.size > maxInventoryBytes) throw new Error("source_too_large");
    const buffer = Buffer.alloc(before.size);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, offset);
      if (!bytesRead) throw new Error("source_changed");
      offset += bytesRead;
    }
    const after = await stat(path);
    if (before.ino !== after.ino || before.dev !== after.dev ||
        before.size !== after.size || before.mtimeMs !== after.mtimeMs) {
      throw new Error("source_changed");
    }
    return decode(buffer);
  } finally {
    await handle.close();
  }
}

// The operator configures one trusted origin on the worker. Never forward
// source credentials to redirects or send database credentials to the feed.
export async function fetchExport(address, token, request = fetch) {
  const url = new URL(address);
  if (url.protocol !== "https:" || url.username || url.password || url.hash)
    throw new Error("invalid_feed_url");
  const response = await request(url, {
    headers: { Accept: "text/csv", ...(token && { Authorization: "Bearer " + token }) },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000),
  });
  if (response.status !== 200 || !response.body) {
    await response.body?.cancel();
    throw new Error("feed_http_" + response.status);
  }
  if (!/^text\/csv(?:;|$)/i.test(response.headers.get("content-type") || "")) {
    await response.body.cancel();
    throw new Error("unexpected_feed_format");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxInventoryBytes) throw new Error("source_too_large");
    chunks.push(chunk);
  }
  return decode(Buffer.concat(chunks, size));
}
