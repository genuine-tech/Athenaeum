import assert from "node:assert/strict";
import test from "node:test";
import { catalogue, courses } from "../scripts/demo/catalogue.mjs";
import { planImport } from "../scripts/demo/plan.mjs";
import { prepareVectors } from "../scripts/demo/prepare.mjs";
import { readAid } from "../lib/study-aid.ts";

const subjects = courses.map(({ code }, i) => ({ code, id: String(i) }));
const plan = (rows = [], passages = [], cards = []) =>
  planImport(catalogue, subjects, path => "https://example.test/" + path, rows, passages, cards);

test("demo collection has six materials per subject and no invented authors or votes", () => {
  assert.equal(catalogue.length, 30);
  assert.equal(new Set(catalogue.map(r => r.id)).size, 30);
  assert.equal(new Set(catalogue.map(r => r.path)).size, 30);
  for (const course of courses) {
    const items = catalogue.filter(r => r.code === course.code);
    assert.equal(items.length, 6);
    for (const type of ["notes", "syllabus", "question_paper", "ppt"])
      assert.ok(items.some(item => item.type === type));
  }
  const rows = plan();
  for (const { row, item, cards } of rows) {
    assert.match(row.title, /^\[Demo\]/);
    assert.equal(row.uploader_id, null);
    assert.equal(row.upvotes, undefined);
    assert.equal(row.status, "processing");
    if (cards) assert.ok(readAid("flashcards", item.cards));
  }
  const old = rows.filter(p => p.row.freshness_score < 0.5);
  assert.equal(old.length, 1);
  assert.ok(rows.some(p => p.row.supersedes_resource_id === old[0].row.id));
});

test("replay resumes a staged resource without duplicating its vector or study aid", () => {
  const [{ item, row }] = plan();
  const chunk = { id: item.id, resource_id: item.id, content: item.text, chunk_index: 0, embedding: Array(768).fill(1) };
  const aid = { resource_id: item.id, aid_type: "flashcards" };
  const [pending] = plan([row], [chunk], [aid]);
  assert.equal(pending.insert || pending.embed || pending.cards, false);
  assert.equal(pending.publish, true);
  assert.equal(plan([{ ...row, status: "ready" }], [chunk], [aid])[0].publish, false);
  for (const change of [{ status: "archived" }, { title: "Edited" }, { uploader_id: "someone" }])
    assert.throws(() => plan([{ ...row, ...change }]), /conflict/);
  assert.throws(() => plan([row], [chunk, chunk]), /conflict/);
  assert.throws(() => planImport(catalogue, [], String, [], [], []), /subject/);
});

test("missing or malformed provider vectors stop preparation", async () => {
  for (const embeddings of [[], [{ values: [1] }], [{ values: Array(768).fill(0) }]]) {
    await assert.rejects(prepareVectors([catalogue[0]], "test", async () => Response.json({ embeddings })));
  }
});
