import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { receipt } from "../scripts/inventory-receipt.mjs";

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
  const run = (...args) => spawnSync(process.execPath,
    ["--experimental-strip-types", resolve("scripts/run-inventory-job.mjs"), ...args], {
      cwd, env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "" },
      encoding: "utf8", timeout: 15000,
    });
  assert.equal(run("--check", "audit").status, 2);
  assert.equal(run("apply", "--initialize").status, 2);
  assert.deepEqual(await readdir(cwd), []);
  const job = run("audit");
  assert.equal(job.status, 1);
  assert.equal(JSON.parse(job.stdout).reason, "missing_database");
  const path = join(cwd, ".inventory-schedule");
  assert.equal(run("--manual", "audit").status, 1);
  assert.equal(await readFile(join(path, "audit.json"), "utf8"), job.stdout);
  assert.equal(JSON.parse(await readFile(join(path, "manual", "audit.json"), "utf8")).ok, false);
});
