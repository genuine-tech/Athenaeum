import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readExport } from "../scripts/inventory-source.mjs";

test("local feed preserves text and rejects empty, corrupt and oversized deliveries", async t => {
  const root = await mkdtemp(join(tmpdir(), "athenaeum-test-"));
  const file = join(root, "data.csv");
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(file, "\uFEFFaccession,title\r\n001,पुस्तक");
  assert.equal(await readExport(file), "accession,title\r\n001,पुस्तक");
  await assert.rejects(readExport("data.xlsx"), /expected_csv_path/);
  for (const [data, reason] of [["", /empty_source/], [Buffer.from([255]), /invalid_encoding/],
    [Buffer.alloc(262145), /source_too_large/]]) {
    await writeFile(file, data);
    await assert.rejects(readExport(file), reason);
  }
});
