// Opt-in integration test. Uses the local production server and its Supabase project.
import { createClient } from "@supabase/supabase-js";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

if (process.argv[2] !== "--live") throw Error("Pass --live to create and remove temporary Supabase fixtures.");
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, NEXT_PUBLIC_SUPABASE_ANON_KEY: anon } = process.env;
const client = k => createClient(url, k, { auth: { persistSession: false, autoRefreshToken: false } });
const db = client(key);
function check({ data, error }) {
  if (error) throw Error(error.code ?? error.status ?? "Supabase request failed");
  return data;
}
const users = [], owned = [];
const api = "http://127.0.0.1:3002/api/";
function request(path, headers, options = {}) {
  return fetch(api + path, { headers, redirect: "error", signal: AbortSignal.timeout(30000), ...options });
}
async function account() {
  const email = "services-" + randomUUID() + "@example.invalid", password = randomUUID() + "Aa1!";
  const { user } = check(await db.auth.admin.createUser({ email, password, email_confirm: true }));
  users.push(user.id);
  const { session } = check(await client(anon).auth.signInWithPassword({ email, password }));
  return { authorization: "Bearer " + session.access_token };
}

async function verifyPdf(kind, bucket, owner, other) {
  const path = users[0] + "/current.pdf", files = db.storage.from(bucket), endpoint = "erp/" + kind;
  const bytes = execFileSync("python", ["-c", `import sys
from reportlab.pdfgen.canvas import Canvas
c = Canvas(sys.stdout.buffer)
c.drawString(50,700,"QA TEST ONLY - NO OFFICIAL VALUE - ${kind}")
c.save()`]);
  const revision = randomUUID();
  const metadata = { revision, expiry: "2099-12-31", digest: createHash("sha256").update(bytes).digest("hex") };
  const options = { contentType: "application/pdf", cacheControl: "0", metadata };
  check(await files.upload(path, bytes, options));
  owned.push({ files, path });
  const res = await request(endpoint, owner);
  assert.equal(res.status, 200, kind + " status");
  assert.deepEqual(await res.json(), { state: "ready", bytes: bytes.length, expiry: metadata.expiry, revision });
  assert.equal((await request(endpoint, other).then(r => r.json())).state, "empty");
  assert.equal((await request(endpoint)).status, 401);
  const download = (headers, id) => request(endpoint + "?download=1", { ...headers, "If-Match": '"' + id + '"' });
  assert.equal((await download(other, revision)).status, 404);
  assert.equal((await download(owner, randomUUID())).status, 412);
  const got = await download(owner, revision);
  assert.equal(got.status, 200);
  assert.equal(got.headers.get("etag"), '"' + revision + '"');
  assert.match(got.headers.get("cache-control"), /no-store/);
  assert.ok(Buffer.from(await got.arrayBuffer()).equals(bytes));
  check(await files.update(path, bytes, { ...options, metadata: { ...metadata, revision: randomUUID(), expiry: "2020-01-01" } }));
  assert.equal((await request(endpoint, owner).then(r => r.json())).state, "expired");
  assert.equal((await download(owner, revision)).status, 410);
  console.log(kind, "ownership, revision, download and expiry passed");
}

try {
  assert.equal((await request("erp/hall-ticket")).status, 401);
  const owner = await account(), other = await account();
  await verifyPdf("hall-ticket", "exam-tickets", owner, other);
  await verifyPdf("fee-statement", "fee-statements", owner, other);
  const list = await request("placement", owner).then(r => r.json());
  assert.equal(list.isDemo, false);
  assert.equal(list.canApply, true);
  console.log("Live drives", list.drives.length);
  const res = await request("placement", { ...owner, "content-type": "application/json" }, {
    method: "POST", body: JSON.stringify({ action: "apply", drive_id: randomUUID() }),
  });
  assert.equal(res.status, 409);
} finally {
  const cleanup = await Promise.allSettled(owned.map(async ({ files, path }) => {
    check(await files.remove([path]));
    assert.equal(check(await files.list(users[0])).length, 0);
  }));
  cleanup.push(...await Promise.allSettled(users.map(async id => check(await db.auth.admin.deleteUser(id)))));
  assert.ok(cleanup.every(result => result.status === "fulfilled"), "Fixture removal failed");
  console.log("Removed", users.length, "students and", owned.length, "PDFs");
}
