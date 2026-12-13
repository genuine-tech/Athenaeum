// Creates one disposable student. Synthetic resources may briefly appear in the Vault.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";

if (process.argv[2] !== "--live") throw Error("Pass --live only with an authorized test project");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const client = key => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const db = client(process.env.SUPABASE_SERVICE_ROLE_KEY);
const student = client(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const bucket = db.storage.from("resources");
const endpoint = "http://127.0.0.1:3029/api/resources/upload";
const types = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  png: "image/png", jpeg: "image/jpeg",
};
const formats = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(types);
assert.ok(formats.every(format => Object.hasOwn(types, format)));
function checked({ data, error }) {
  if (error) throw Error("Supabase request failed: " + (error.code ?? error.status));
  return data;
}

async function clean(id) {
  const rows = checked(await db.from("resources").select("id").eq("uploader_id", id));
  if (rows.length) {
    checked(await db.from("resources").delete().eq("uploader_id", id).in("id", rows.map(r => r.id)));
    assert.equal(checked(await db.from("resource_chunks").select("id").in("resource_id", rows.map(r => r.id))).length, 0);
  }
  const files = checked(await bucket.list(id));
  if (files.length) checked(await bucket.remove(files.map(file => id + "/" + file.name)));
  assert.equal(checked(await bucket.list(id)).length, 0);
  assert.equal(checked(await db.from("resources").select("id").eq("uploader_id", id)).length, 0);
}

const credentials = { email: "release-" + randomUUID() + "@example.invalid", password: randomUUID() + "Aa1!" };
const { user } = checked(await db.auth.admin.createUser({ ...credentials, email_confirm: true }));
try {
  const { session } = checked(await student.auth.signInWithPassword(credentials));
  const upload = async (kind, bytes) => {
    const body = new FormData();
    body.set("file", new Blob([bytes], { type: types[kind] }), "transactions." + kind);
    body.set("title", "[QA] Transaction isolation notes " + kind);
    return fetch(endpoint, {
      method: "POST", body, redirect: "error", signal: AbortSignal.timeout(45000),
      headers: { Authorization: "Bearer " + session.access_token },
    });
  };
  assert.equal((await upload("png", Buffer.from("wrong format"))).status, 415);
  assert.equal(checked(await bucket.list(user.id)).length, 0);
  for (const kind of formats) {
    const bytes = execFileSync("python", ["-B", "scripts/release_fixture.py", kind]);
    const response = await upload(kind, bytes);
    assert.equal(response.status, 201, kind + " upload returned " + response.status);
    const { resource } = await response.json();
    assert.equal(resource.uploader_id, user.id);
    assert.equal(resource.file_type, types[kind]);
    const [file] = checked(await bucket.list(user.id));
    const original = checked(await bucket.download(user.id + "/" + file.name));
    assert.ok(Buffer.from(await original.arrayBuffer()).equals(bytes));
    const deadline = Date.now() + 120000;
    let row;
    do {
      await delay(2000);
      row = checked(await db.from("resources").select("status,ai_summary,ai_confidence")
        .eq("id", resource.id).eq("uploader_id", user.id).single());
    } while (row.status === "processing" && Date.now() < deadline);
    const chunks = checked(await db.from("resource_chunks").select("embedding").eq("resource_id", resource.id));
    console.log(kind, row.status, "confidence", row.ai_confidence, "chunks", chunks.length);
    assert.equal(row.status, "ready");
    assert.ok(row.ai_summary && row.ai_confidence >= 0.6 && chunks.length);
    for (const chunk of chunks) {
      const vector = typeof chunk.embedding === "string" ? JSON.parse(chunk.embedding) : chunk.embedding;
      assert.ok(vector.length === 768 && vector.every(Number.isFinite) && vector.some(n => n !== 0));
    }
    await clean(user.id);
  }
} finally {
  await clean(user.id);
  checked(await db.auth.admin.deleteUser(user.id));
  console.log("Removed temporary resources, chunks, files and account");
}
