import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { courses } from "../scripts/demo/catalogue.mjs";

test("a fresh database supports the demo subjects and filtered pgvector retrieval", async t => {
  const db = new PGlite({ extensions: { vector } });
  t.after(() => db.close());
  // Minimal equivalents of the schemas provided by Supabase before our migrations.
  await db.exec(`
    create role service_role bypassrls;
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb);
    create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
    create function auth.role() returns text language sql as $$ select current_user::text $$;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean);
    create table storage.objects(bucket_id text, owner uuid);
  `);
  const dir = "supabase/migrations/";
  for (const name of (await readdir(dir)).filter(file => file.endsWith(".sql")).sort()) {
    try {
      await db.exec(await readFile(dir + name, "utf8"));
    } catch (error) {
      assert.fail(name + ": " + error.message);
    }
  }
  const query = async (sql, values) => (await db.query(sql, values)).rows;
  const subjects = await query("select id,code from subjects");
  assert.deepEqual(subjects.map(s => s.code).sort(), courses.map(s => s.code).sort());
  const input = JSON.stringify([1, ...Array(767).fill(0)]);
  await db.exec("set role service_role");
  for (const [type, status] of [["notes", "ready"], ["syllabus", "ready"], ["notes", "archived"]]) {
    const [{ id }] = await query(`insert into resources (subject_id,title,file_url,resource_type,status)
      values ($1, 'Test', 'https://example.test', $2, $3) returning id`, [subjects[0].id, type, status]);
    await query(`insert into resource_chunks(resource_id,chunk_index,content,embedding)
      values ($1,1,'second',$2), ($1,0,'first   passage',$2)`, [id, input]);
  }
  const search = "select * from search_vault_resources($1, $2, $3)";
  const hits = await query(search, [input, subjects[0].id, "notes"]);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].matched_excerpt, "first passage");
  assert.equal(hits[0].similarity, 1);
  assert.equal((await query(search, [input, null, null])).length, 2);
  assert.equal((await query(search, [input, subjects[1].id, null])).length, 0);
  await db.exec("reset role; set role anon");
  await assert.rejects(query(search, [input, null, null]), /permission denied/);
});
