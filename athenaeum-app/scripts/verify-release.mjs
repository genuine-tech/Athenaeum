// Read public data and exercise signed-out denials. Never submit valid changes.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = process.env.APP_URL || "http://127.0.0.1:3029";
async function check(path, status = 200, body) {
  const response = await fetch(new URL("/api/" + path, base), {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(response.status, status, path + " returned " + response.status);
  assert.match(response.headers.get("content-type"), /application\/json/);
  const data = await response.json();
  if (status >= 400) assert.ok(data.error, path);
  return data;
}

const probe = await fetch(new URL("/api/health", base), {
  redirect: "error", signal: AbortSignal.timeout(20000),
});
assert.equal(probe.status, 200, "Service is not ready");
assert.deepEqual(await probe.json(), { ready: true });
assert.match(probe.headers.get("cache-control") || "", /no-store/i);
assert.equal(probe.headers.get("x-content-type-options"), "nosniff");
assert.equal(probe.headers.get("x-frame-options"), "SAMEORIGIN");
assert.equal(probe.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
console.log("Readiness, cache policy and browser protections passed");

const { subjects } = await check("subjects");
const { resources, total } = await check("resources");
const overview = await check("analytics/overview");
assert.ok(subjects.length > 0 && resources.length > 0, "Seed the academic catalogue first");
assert.ok(resources.every(item => item.status === "ready"));
assert.equal(overview.readyResources, total);
const sample = resources.find(item => item.subject_id && item.resource_type);
assert.ok(sample);
const query = new URLSearchParams({ subject_id: sample.subject_id, resource_type: sample.resource_type });
const filtered = await check("resources?" + query);
assert.ok(filtered.resources.some(item => item.id === sample.id));
assert.ok(filtered.resources.every(item =>
  item.status === "ready" && item.subject_id === sample.subject_id && item.resource_type === sample.resource_type));
for (const path of ["erp", "attendance", "placement"]) {
  assert.equal((await check(path)).isDemo, true, path);
}
console.log(subjects.length, "subjects,", total, "published resources, filters and guest views passed");

for (const path of ["erp/records", "erp/fee-statement", "erp/hall-ticket", "library/inventory", "profile/activity"]) {
  await check(path, 401);
}
const id = randomUUID();
for (const path of ["subjects", "erp/records", "resources/upload", "resources/" + id + "/approve", "resources/" + id + "/process"]) {
  await check(path, 401, {});
}
await check("placement", 401, { action: "apply", drive_id: id });
await check("search/semantic", 400, { query: "" });
console.log("Private reads, signed-out writes and invalid search handling passed");

if (process.argv.includes("--semantic")) {
  const { results, fallback } = await check("search/semantic", 200, {
    query: "Which algorithm finds shortest paths from one source in a graph with nonnegative edge weights?",
  });
  assert.equal(fallback, false, "Semantic search fell back to keywords");
  assert.ok(results.length > 0);
  assert.ok(results.slice(0, 5).some(row => /dijkstra/i.test(row.title + " " + row.match_excerpt)));
  assert.equal(new Set(results.map(row => row.id)).size, results.length);
  for (const [index, row] of results.entries()) {
    assert.ok(Number.isFinite(row.similarity) && row.match_excerpt?.trim());
    if (index) assert.ok(row.similarity <= results[index - 1].similarity);
  }
  console.log("Live semantic ranking, unique hits and excerpts passed");
}
