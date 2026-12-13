import { exercisePlacements } from "./placement-database.mjs";
import { exerciseRecords } from "./academic-records.mjs";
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

  const createUpload = async (status, prior = null) => (await query(
    `insert into resources(title,file_url,status,subject_id,supersedes_resource_id)
     values ('Upload','https://example.test',$1,$2,$3) returning id`,
    [status, subjects[1].id, prior]))[0].id;
  const publish = async (id, passages, reviewer = null, type = "notes") => (await query(
    "select publish_vault_resource($1,$2,$3,$4) as published",
    [id, JSON.stringify({ resource_type: type, ai_tags: ["exam"], is_academic_content: true }),
      JSON.stringify(passages), reviewer]))[0].published;
  const resource = async id => (await query("select * from resources where id = $1", [id]))[0];
  const passage = { content: "Indexed text", embedding: [0, 1, ...Array(766).fill(0)] };
  const lookup = () => query(search, [JSON.stringify(passage.embedding), subjects[1].id, "notes"]);
  await t.test("only a fully indexed upload becomes searchable and repeated jobs do nothing", async () => {
    const id = await createUpload("processing");
    await assert.rejects(publish(id, []), /Missing search passages/);
    await assert.rejects(publish(id, [{ ...passage, embedding: Array(768).fill(0) }]), /Invalid search passage/);
    assert.equal((await resource(id)).status, "processing");
    assert.equal(await publish(id, [passage]), true);
    assert.equal(await publish(id, [passage]), false);
    assert.deepEqual((await lookup()).map(hit => hit.resource_id), [id]);
    assert.equal((await resource(id)).approved_by, null);
  });

  await t.test("a failed revision rolls back chunks and freshness, a valid one excludes its parent", async () => {
    const parent = (await lookup())[0].resource_id;
    const edition = await createUpload("processing", parent);
    await assert.rejects(publish(edition, [passage], null, "invalid"), /check constraint/);
    assert.equal(Number((await resource(parent)).freshness_score), 1);
    assert.deepEqual(await query("select id from resource_chunks where resource_id=$1", [edition]), []);
    assert.equal(await publish(edition, [passage]), true);
    assert.equal(Number((await resource(parent)).freshness_score), 0.3);
    assert.equal((await resource(edition)).duplicate_of, null);
    const copy = await createUpload("processing");
    assert.equal(await publish(copy, [passage]), true);
    const flagged = await resource(copy);
    assert.equal(flagged.duplicate_of, parent);
    assert.equal(Number(flagged.freshness_score), 0.5);
  });

  await t.test("only staff can approve a waiting upload and a rejection wins against late work", async () => {
    await db.exec("reset role");
    const account = async role => (await query(
      `insert into auth.users(id,email,raw_app_meta_data)
       values(gen_random_uuid(), $1, $2) returning id`,
      [role + "@example.test", JSON.stringify({ campus_role: role })]))[0].id;
    const student = await account("student");
    const faculty = await account("faculty");
    await db.exec("set role service_role");
    for (const state of ["needs_review", "pending_approval"]) {
      const queued = await createUpload(state);
      assert.equal(await publish(queued, [passage]), false);
      await assert.rejects(publish(queued, [passage], student), /insufficient_privilege|insufficient privilege/i);
      assert.ok(!(await lookup()).some(hit => hit.resource_id === queued));
      assert.equal(await publish(queued, [passage], faculty), true);
      assert.ok((await lookup()).some(hit => hit.resource_id === queued));
      assert.equal((await resource(queued)).approved_by, faculty);
      assert.equal(await publish(queued, [passage], faculty), false);
    }
    for (const state of ["archived", "flagged"]) {
      assert.equal(await publish(await createUpload(state), [passage], faculty), false);
    }
    for (const role of ["anon", "authenticated"]) {
      await db.exec("reset role; set role " + role);
      await assert.rejects(publish(student, [passage], faculty), /permission denied/);
    }
  });
  await exerciseRecords(db, t);
  await exercisePlacements(db, t);
  await db.exec("reset role; set role anon");
  await assert.rejects(query(search, [input, null, null]), /permission denied/);

  await t.test("a migrated snapshot restores records and ranked vector retrieval in a new instance", async restore => {
    await db.exec("reset role");
    const counts = `select
      (select count(*) from resources) as resources,
      (select count(*) from resource_chunks) as chunks,
      (select count(*) from placement_applications) as applications,
      (select count(*) from profiles) as profiles`;
    const expected = await query(counts);
    assert.ok(Object.values(expected[0]).every(value => Number(value) > 0));
    const params = [input, subjects[0].id, "notes"];
    const before = await query(search, params);
    assert.equal(before.length, 1);
    const snapshot = await db.dumpDataDir();
    await restore.test("the fixture loses its indexed passages after the snapshot", async () => {
      // Only the in-memory source is changed. The restored database must recover the missing hit.
      const deleted = await query("delete from resource_chunks where resource_id = $1 returning id",
        [before[0].resource_id]);
      assert.equal(deleted.length, 2);
      assert.deepEqual(await query(search, params), []);
    });
    const restored = new PGlite({ extensions: { vector }, loadDataDir: snapshot });
    try {
      assert.deepEqual((await restored.query(counts)).rows, expected);
      await restored.exec("set role service_role");
      assert.deepEqual((await restored.query(search, params)).rows, before);
      await restore.test("restored private operations still deny unprivileged roles", async () => {
        for (const role of ["anon", "authenticated"]) {
          await restored.exec("reset role; set role " + role);
          await assert.rejects(restored.query(search, params), { code: "42501" });
          await assert.rejects(restored.query("select apply_for_placement(null, null)"), { code: "42501" });
        }
      });
    } finally {
      await restored.close();
    }
  });
});
