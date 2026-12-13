import assert from "node:assert/strict";
import { catalogue } from "./catalogue.mjs";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3002");
async function read(path) {
  const response = await fetch(new URL(path, origin), {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  assert.ok(response.ok, path + " returned " + response.status);
  return response.json();
}

const missing = new Map(catalogue.map(item => [item.id, item]));
let offset = 0;
while (missing.size) {
  const { resources, total } = await read("/api/resources?limit=100&offset=" + offset);
  for (const row of resources) {
    const item = missing.get(row.id);
    if (!item) continue;
    assert.equal(row.status, "ready");
    assert.equal(row.subjects?.code, item.code);
    assert.equal(row.title, "[Demo] " + item.title);
    assert.ok(new URL(row.file_url).pathname.endsWith("/" + item.path));
    missing.delete(row.id);
  }
  offset += resources.length;
  if (!resources.length || offset >= total) break;
}
assert.deepEqual([...missing.keys()], [], "Missing published resources");
const stats = await read("/api/analytics/overview");
assert.ok(stats.readyResources >= catalogue.length && stats.totalResources >= stats.readyResources);
console.log(catalogue.length, "demo resources visible in Vault.", stats.readyResources, "ready in Analytics.");

for (const [code, query] of [
  ["DS101", "repair an unbalanced binary search tree"],
  ["DBMS201", "when should a relation be decomposed to avoid update anomalies"],
  ["OS202", "how does memory decide which page to evict"],
]) {
  const expected = catalogue.find(item => item.key === code + "-unit-1");
  const data = await read("/api/search/semantic?q=" + encodeURIComponent(query));
  assert.equal(data.fallback, false, data.fallback_reason);
  const first = data.results[0];
  assert.equal(first?.id, expected.id, query);
  assert.ok(first.similarity > 0);
  console.log(code, first.title, first.similarity.toFixed(3));
}
