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
