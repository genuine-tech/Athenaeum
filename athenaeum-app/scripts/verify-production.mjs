import assert from "node:assert/strict";

const origin = "https://athenaeum-genuine-tech.vercel.app";
for (const path of ["/api/health", "/", "/browse", "/auth/reset", "/profile"]) {
  const response = await fetch(origin + path, {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200, path + " returned " + response.status);
  const headers = response.headers;
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("x-frame-options"), "SAMEORIGIN");
  assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.match(headers.get("permissions-policy") || "", /microphone=\(self\)/);
  if (path === "/api/health") {
    assert.match(headers.get("cache-control") || "", /no-store/i);
    assert.deepEqual(await response.json(), { ready: true });
  } else {
    assert.match(headers.get("content-type") || "", /text\/html/);
    assert.match(await response.text(), /<title>[^<]*Athenaeum/i);
  }
  console.log(path, "passed");
}
