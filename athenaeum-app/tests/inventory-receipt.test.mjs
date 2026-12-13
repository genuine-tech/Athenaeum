import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { publishLatest, receipt } from "../scripts/inventory-receipt.mjs";

function offlineJob(cwd) {
  return (...args) => spawnSync(process.execPath,
    ["--experimental-strip-types", resolve("scripts/run-inventory-job.mjs"), ...args], {
      cwd, env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "" },
      encoding: "utf8", timeout: 15000,
    });
}

test("summaries exclude source data and blocked rows", () => {
  const event = { state: "blocked", issues: [{ message: "PRIVATE" }], url: "PRIVATE", token: "PRIVATE" };
  const report = receipt("apply", event, new Date().toISOString());
  assert.equal(report.issueCount, 1);
  assert.equal(report.ok, false);
  assert.doesNotMatch(JSON.stringify(report), /PRIVATE/);
});

test("job exit codes reflect failure without overwriting a scheduled receipt during diagnostics", async t => {
  const cwd = await mkdtemp(join(tmpdir(), "inventory-job-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const run = offlineJob(cwd);
  assert.equal(run("--check", "audit").status, 2);
  assert.equal(run("apply", "--initialize").status, 2);
  assert.deepEqual(await readdir(cwd), []);
  const job = run("audit");
  assert.equal(job.status, 1);
  assert.equal(JSON.parse(job.stdout).reason, "missing_database");
  const path = join(cwd, ".inventory-schedule");
  const latest = await readFile(join(path, "latest.json"), "utf8");
  assert.equal(run("--manual", "audit").status, 1);
  assert.equal(await readFile(join(path, "latest.json"), "utf8"), latest);
  assert.equal(await readFile(join(path, "audit.json"), "utf8"), job.stdout);
  assert.equal(JSON.parse(await readFile(join(path, "manual", "audit.json"), "utf8")).ok, false);
});

test("scheduled preview validates the file while apply refuses an absent baseline", async t => {
  const cwd = await mkdtemp(join(tmpdir(), "inventory-feed-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const file = join(cwd, "feed.csv");
  await writeFile(file, "invalid-header\nPRIVATE");
  const env = {
    ...process.env,
    LIBRARY_SYNC_FILE: file, LIBRARY_SYNC_URL: "", LIBRARY_SYNC_TOKEN: "",
    LIBRARY_SYNC_ADMIN: "00000000-0000-4000-8000-000000000001",
    LIBRARY_SYNC_CHECKPOINT: join(cwd, "stock.inventory.json"),
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:1", SUPABASE_SERVICE_ROLE_KEY: "test",
    LIBRARY_SYNC_SECONDS: "900", LIBRARY_SYNC_MAX_ADD: "20",
  };
  for (const [mode, expected] of [["preview", "blocked"], ["apply", "checkpoint_missing"]]) {
    const job = spawnSync(process.execPath,
      ["--experimental-strip-types", resolve("scripts/run-inventory-job.mjs"), mode],
      { cwd, env, encoding: "utf8", timeout: 10000 });
    assert.equal(job.status, 1);
    assert.equal(JSON.parse(job.stdout).state, expected);
    assert.doesNotMatch(job.stdout, /PRIVATE/);
  }
  assert.deepEqual((await readdir(cwd)).sort(), [".inventory-schedule", "feed.csv"]);
});

test("changing scheduled modes replaces the latest result and scopes it to the project", async t => {
  const dir = await mkdtemp(join(tmpdir(), "inventory-latest-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const latest = async () => JSON.parse(await readFile(join(dir, "latest.json"), "utf8"));
  await publishLatest(dir, { mode: "apply", copies: 2 }, "https://first.example");
  const first = await latest();
  assert.match(first.project, /^[a-f0-9]{64}$/);
  await publishLatest(dir, { mode: "audit", expected: 5 }, "https://second.example");
  const second = await latest();
  assert.equal(second.mode, "audit");
  assert.notEqual(second.project, first.project);
  assert.equal(second.copies, undefined);
  assert.doesNotMatch(JSON.stringify(second), /second.example/);
  assert.deepEqual(await readdir(dir), ["latest.json"]);
});

test("only timed runs may supply the inventory reporting interval", async t => {
  const cwd = await mkdtemp(join(tmpdir(), "inventory-interval-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const run = offlineJob(cwd);
  for (const invalid of ["", "4", "15.5", "1441", "bad"]) {
    assert.equal(run("--interval=" + invalid, "audit").status, 2);
  }
  assert.equal(run("--manual", "--interval=15", "audit").status, 2);
  assert.deepEqual(await readdir(cwd), []);
  for (const minutes of [5, 15, 1440]) {
    const job = run("--interval=" + minutes, "audit");
    assert.equal(job.status, 1);
    const latest = JSON.parse(await readFile(join(cwd, ".inventory-schedule/latest.json"), "utf8"));
    assert.equal(latest.intervalMinutes, minutes);
    assert.equal(latest.reason, "missing_database");
  }
});
