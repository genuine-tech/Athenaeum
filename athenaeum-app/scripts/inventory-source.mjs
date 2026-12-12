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
