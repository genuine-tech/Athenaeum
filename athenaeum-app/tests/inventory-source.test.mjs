import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readExport, fetchExport } from "../scripts/inventory-source.mjs";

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

test("HTTPS feed refuses redirects, partial files, login pages and large streams", async () => {
  const url = "https://library.example/export";
  const request = async (address, options) => {
    assert.equal(address.href, url);
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.Authorization, "Bearer test");
    return new Response("header", { headers: { "Content-Type": "text/csv; charset=UTF-8" } });
  };
  assert.equal(await fetchExport(url, "test", request), "header");
  for (const bad of ["http://example.test", "https://user@example.test"])
    await assert.rejects(fetchExport(bad, "", request), /invalid_feed_url/);
  for (const status of [206, 302, 401, 503])
    await assert.rejects(fetchExport(url, null, () => new Response("", { status })), /feed_http/);
  await assert.rejects(fetchExport(url, null, () => new Response("<html>")), /unexpected_feed_format/);
  await assert.rejects(fetchExport(url, null, () => new Response("x".repeat(262145),
    { headers: { "Content-Type": "text/csv" } })), /source_too_large/);
});
