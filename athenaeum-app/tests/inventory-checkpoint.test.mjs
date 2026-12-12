import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  feedScope, snapshot, omissions, loadCheckpoint, saveCheckpoint, serialize, withWriter,
} from "../scripts/inventory-checkpoint.mjs";

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "inventory-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return { dir, path: join(dir, "stock.inventory.json") };
}

const scope = feedScope({ database: "private-db", url: "https://feed.example/?secret" });
const initial = snapshot(scope, ["PRIVATE-001", "PRIVATE-002"]);

test("membership survives restarts, ignores order and detects same-size substitutions", async t => {
  const { path } = await fixture(t);
  assert.equal(await loadCheckpoint(path, scope), null);
  await saveCheckpoint(path, initial);
  assert.doesNotMatch(await readFile(path, "utf8"), /PRIVATE|private-db|secret|feed.example/);
  const saved = await loadCheckpoint(path, scope);
  assert.deepEqual(saved, initial);
  assert.equal(omissions(saved, snapshot(scope, ["PRIVATE-002", "PRIVATE-001"])), 0);
  assert.equal(omissions(saved, snapshot(scope, ["PRIVATE-002", "NEW"])), 1);
  await assert.rejects(loadCheckpoint(path, "other"), /checkpoint_mismatch/);
  const full = snapshot(scope, Array.from({ length: 200 }, (_, i) => String(i)));
  await saveCheckpoint(path, full);
  assert.deepEqual(await loadCheckpoint(path, scope), full);
});

test("corrupt or incompatible state cannot silently become a new baseline", async t => {
  const { path } = await fixture(t);
  for (const body of ["{", " ".repeat(16385), serialize(initial).replace("members", "entries"),
    serialize({ ...initial, version: 2 }), serialize(snapshot(scope, [])),
    serialize(snapshot(scope, ["same", "same"])), serialize({ ...initial, members: ["invalid"] })]) {
    await writeFile(path, body);
    await assert.rejects(loadCheckpoint(path, scope), /checkpoint_invalid/);
  }
});

test("a second writer cannot enter, and failed cycles release their lock", async t => {
  const { path, dir } = await fixture(t);
  await assert.rejects(withWriter(path, async () => {
    await assert.rejects(withWriter(path, assert.fail), /checkpoint_busy/);
    throw new Error("interrupted");
  }), /interrupted/);
  await withWriter(path, () => saveCheckpoint(path, initial));
  assert.deepEqual(await readdir(dir), ["stock.inventory.json"]);
});
