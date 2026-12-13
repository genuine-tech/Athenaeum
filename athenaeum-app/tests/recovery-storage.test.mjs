import assert from "node:assert/strict";
import test from "node:test";
import { recoveryStorage } from "../lib/supabase/recovery-storage.ts";

test("only PKCE verifiers survive a new tab or refresh", () => {
  const saved = new Map();
  const shared = {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: key => saved.delete(key),
  };
  const request = recoveryStorage(shared);
  const callback = recoveryStorage(shared);
  for (const suffix of ["-code-verifier", "-flow-id-code-verifier", "-flows-code-verifier"]) {
    const key = "reset" + suffix;
    request.setItem(key, "proof");
    assert.equal(callback.getItem(key), "proof");
    callback.removeItem(key);
    assert.equal(request.getItem(key), null);
  }
  for (const key of ["reset", "reset-user", "other"]) {
    callback.setItem(key, "private");
    assert.equal(callback.getItem(key), "private");
    assert.equal(request.getItem(key), null);
    assert.equal(recoveryStorage(shared).getItem(key), null);
    callback.removeItem(key);
    assert.equal(callback.getItem(key), null);
  }
  assert.equal(saved.size, 0);
});
