import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { catalogue } from "./catalogue.mjs";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3002");
async function post(path, body) {
  const response = await fetch(new URL("/api/" + path, origin), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(120000), redirect: "error",
  });
  assert.equal(response.status, 200, path + " returned " + response.status);
  return response.json();
}

const normalize = text => text.replace(/\s+/g, " ").trim();
const response = await fetch(new URL("/api/resources?limit=100", origin), { signal: AbortSignal.timeout(15000) });
assert.ok(response.ok);
const { resources } = await response.json();
const cases = [
  ["DS101", "What rotations are needed after inserting 30, 10, 20 into an AVL tree?", [/left/i, /right/i, /10/, /30/]],
  ["DBMS201", "Why is the split of Enrollment into Takes and Teaching lossless?", [/course/i, /teaching/i]],
  ["OS202", "With three empty frames and references A, B, C, A, D, which pages do FIFO and LRU evict?", [/FIFO/i, /LRU/i, /\bA\b/, /\bB\b/]],
];
for (const [code, message, checks] of cases) {
  const lesson = catalogue.find(item => item.key === code + "-unit-1");
  const resource = resources.find(row => row.id === lesson.id);
  const subject_id = resource?.subject_id;
  assert.ok(subject_id, "Missing demo lesson for " + code);
  const result = await post("chat", { subject_id, message });
  console.log(code, result.mode, result.answer);
  assert.equal(result.mode, "grounded");
  assert.deepEqual(result.cited_resource_ids, [lesson.id]);
  assert.ok(result.evidence.length);
  const markers = [...result.answer.matchAll(/\[Source: ([\w-]+)\]/g)].map(m => m[1]);
  assert.deepEqual(markers, result.evidence.map(row => row.resourceId));
  let material = lesson.text;
  if (process.argv.includes("--pdf")) {
    const url = new URL(resource.file_url);
    const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    assert.equal(url.origin, project.origin);
    assert.equal(url.pathname, "/storage/v1/object/public/resources/" + lesson.path);
    const pdf = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) });
    assert.ok(pdf.ok);
    material = execFileSync(process.env.PYTHON || "python", ["-c", [
      "import fitz, sys",
      "doc = fitz.open(stream=sys.stdin.buffer.read(), filetype='pdf')",
      "print(' '.join(page.get_text() for page in doc))",
    ].join("\n")], { input: Buffer.from(await pdf.arrayBuffer()), encoding: "utf8", timeout: 15000 });
  }
  for (const { quote, resourceId } of result.evidence) {
    assert.equal(resourceId, lesson.id);
    assert.ok(normalize(material).includes(normalize(quote)));
  }
  for (const check of checks) assert.match(result.answer, check);
}
const absent = await post("chat", { message: "What temperature does the recipe specify for baking a lemon tart?" });
assert.equal(absent.mode, "no_evidence");
assert.deepEqual(absent.cited_resource_ids, []);
console.log("Unrelated question returned no citations.");
