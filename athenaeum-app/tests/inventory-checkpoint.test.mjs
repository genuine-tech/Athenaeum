import { synchronize } from "../scripts/inventory-sync.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  openDelivery, feedScope, snapshot, omissions, loadCheckpoint, saveCheckpoint, serialize, withWriter,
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

const csv = "accession,isbn,title,authors,category\n";
const batch = (...ids) => csv + ids.map(id => id + ",0306406152,Title,Author,Science").join("\n");
const review = (rows, action) => ({
  state: "review", revision: "f".repeat(64),
  entries: rows.map(({ accession, isbn }) => ({ accession, isbn, action })),
});

test("incomplete replacements stop after authorization and before writes", async () => {
  const checkpoint = { scope, previous: initial, prepare: assert.fail, confirm: assert.fail };
  const read = () => batch("PRIVATE-002", "NEW");
  const rpc = (rows, revision) => {
    assert.equal(revision, null);
    return review(rows, "add");
  };
  for (const apply of [true, false]) {
    const result = await synchronize({ read, rpc, checkpoint, apply });
    assert.equal(result.state, "incomplete");
    assert.equal(result.absentSincePrevious, 1);
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE/);
  }
  const denied = await synchronize({ read, rpc: () => ({ state: "forbidden" }), checkpoint, apply: true });
  assert.deepEqual(denied, { state: "forbidden" });
});

test("recover a lost commit response only from a stable, verified replay", async () => {
  const saved = [];
  const checkpoint = { scope, previous: null, prepare: () => {}, confirm: value => saved.push(value) };
  const read = () => batch("ONE");
  const rpc = (rows, revision) => revision ? {} : review(rows, "create");
  await assert.rejects(synchronize({ read, rpc, checkpoint, apply: true }), /unconfirmed_write/);
  const current = rows => review(rows, "skip");
  const options = { read, rpc: current, checkpoint };
  await synchronize(options);
  const inputs = [read(), batch("TWO")];
  const changed = await synchronize({ ...options, apply: true, read: () => inputs.shift() });
  assert.equal(changed.state, "source_changed");
  assert.deepEqual(saved, []);
  assert.equal((await synchronize({ ...options, apply: true })).state, "current");
  assert.deepEqual(saved, [snapshot(scope, ["ONE"])]);
});

test("a restarted worker carries unresolved membership forward until the DB confirms it", async t => {
  const { path, dir } = await fixture(t);
  const one = snapshot(scope, ["ONE"]);
  await saveCheckpoint(path, one);
  async function restart(ids, outcome) {
    return withWriter(path, async () => synchronize({
      read: () => batch(...ids), checkpoint: await openDelivery(path, scope), apply: true,
      rpc: (rows, revision) => {
        if (!revision) return review(rows, outcome === "current" ? "skip" : "add");
        if (outcome === "lost") throw new Error("unconfirmed_write");
        if (outcome === "changed") return { state: "changed" };
        assert.fail("unexpected database write");
      },
    }));
  }
  const ids = ["ONE", "TWO"];
  await assert.rejects(restart(ids, "lost"), /unconfirmed_write/);
  assert.deepEqual(await loadCheckpoint(path, scope), one);
  assert.equal((await restart([...ids, "THREE"], "changed")).state, "changed");
  assert.deepEqual(await restart(["ONE", "THREE"]), { state: "unresolved_delivery", missingFromPending: 1 });
  assert.equal((await restart(ids, "current")).state, "current");
  assert.deepEqual(await loadCheckpoint(path, scope), snapshot(scope, ids));
  assert.equal((await restart([...ids, "THREE"], "changed")).state, "changed");
  assert.deepEqual(await readdir(dir), ["stock.inventory.json"]);
});
