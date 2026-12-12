import { resolve } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { configuration } from "../scripts/inventory-config.mjs";

test("worker requires exactly one feed and explicit permission to apply", () => {
  const env = { LIBRARY_SYNC_ADMIN: randomUUID(), LIBRARY_SYNC_FILE: "feed.csv",
    NEXT_PUBLIC_SUPABASE_URL: "https://database.example", SUPABASE_SERVICE_ROLE_KEY: "test" };
  assert.equal(configuration(env, ["--watch"]).apply, false);
  assert.equal(configuration(env, ["--apply"]).watch, false);
  assert.equal(configuration(env, []).maxAdd, 20);
  for (const overrides of [{ LIBRARY_SYNC_ADMIN: "student" }, { LIBRARY_SYNC_FILE: "" },
    { LIBRARY_SYNC_URL: "https://feed.example" }, { LIBRARY_SYNC_MAX_ADD: "201" },
    { LIBRARY_SYNC_SECONDS: "NaN" }, { LIBRARY_SYNC_SECONDS: "0" }, { LIBRARY_SYNC_TOKEN: "test" }])
    assert.throws(() => configuration({ ...env, ...overrides }, []));
  assert.throws(() => configuration(env, ["--aply"]));
});

test("initialization is explicit, local to one checkpoint and never scheduled", () => {
  const env = { LIBRARY_SYNC_ADMIN: randomUUID(), LIBRARY_SYNC_FILE: "feed.csv",
    NEXT_PUBLIC_SUPABASE_URL: "https://database.example", SUPABASE_SERVICE_ROLE_KEY: "test" };
  const args = ["--apply", "--initialize"];
  assert.throws(() => configuration(env, args), /invalid_initialization/);
  for (const path of ["", "relative.inventory.json", resolve("feed.csv"), resolve("package.json")]) {
    assert.throws(() => configuration({ ...env, LIBRARY_SYNC_CHECKPOINT: path }, []), /invalid_checkpoint/);
  }
  const guarded = { ...env, LIBRARY_SYNC_CHECKPOINT: resolve("stock.inventory.json") };
  assert.throws(() => configuration(guarded, ["--initialize"]), /invalid_initialization/);
  assert.throws(() => configuration(guarded, [...args, "--watch"]), /invalid_initialization/);
  assert.equal(configuration(guarded, args).initialize, true);
  assert.equal(configuration(guarded, ["--apply", "--watch"]).initialize, false);
});
