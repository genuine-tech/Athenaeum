import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { feedScope, saveCheckpoint, snapshot } from "../scripts/inventory-checkpoint.mjs";
import { checkSchedule, jobOptions } from "../scripts/inventory-job.mjs";

const db = { NEXT_PUBLIC_SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "private" };
const feed = { ...db, LIBRARY_SYNC_ADMIN: randomUUID(), LIBRARY_SYNC_URL: "https://feed.test" };

test("audit is independent of feed settings and scheduling never enables watch or initialization", () => {
  assert.equal(jobOptions(db, ["audit"]).mode, "audit");
  assert.equal(jobOptions(feed, ["preview"]).apply, false);
  for (const args of [[], ["apply", "--initialize"], ["preview", "--watch"], ["--apply"]]) {
    assert.throws(() => jobOptions(feed, args), /invalid_mode/);
  }
  assert.throws(() => jobOptions(feed, ["apply"]), /checkpoint_required/);
});

test("installation checks the checkpoint identity and rejects unresolved writes", async t => {
  const dir = await mkdtemp(join(tmpdir(), "job-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "feed.inventory.json");
  const options = jobOptions({ ...feed, LIBRARY_SYNC_CHECKPOINT: path }, ["apply"]);
  await assert.rejects(checkSchedule(options), /checkpoint_missing/);
  const baseline = snapshot(feedScope(options), ["1"]);
  await saveCheckpoint(path, baseline);
  await checkSchedule(options);
  await assert.rejects(checkSchedule({ ...options, url: "https://another.test" }), /checkpoint_mismatch/);
  await saveCheckpoint(path + ".pending", baseline);
  await assert.rejects(checkSchedule(options), /unresolved_delivery/);
});
