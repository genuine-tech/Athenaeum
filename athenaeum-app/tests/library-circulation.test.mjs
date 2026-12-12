import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("library permissions, stock and circulation in isolated PostgreSQL", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create table public.profiles (id uuid primary key, role text);
    grant select on public.profiles to service_role;
  `);
  await db.exec(await readFile("supabase/migrations/0006_library_circulation.sql", "utf8"));
  const reader = randomUUID(), other = randomUUID(), staff = randomUUID();
  await db.query("insert into profiles values ($1,'student'), ($2,'student'), ($3,'faculty')", [reader, other, staff]);
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    for (const sql of ["select * from library_copies", "select * from library_books",
      "select library_snapshot(null)", "select library_action(null,null,null)"]) {
      await assert.rejects(db.query(sql), /permission denied/);
    }
  }
  await db.exec("set role service_role");
  const books = Array.from({ length: 7 }, () => randomUUID());
  for (const [i, id] of books.entries()) {
    await db.query("insert into library_books(id,title,authors,category) values ($1,$2,'Author','Science')", [id, "Title " + i]);
    await db.query("insert into library_copies(accession,book_id) values ($1,$2)", ["A" + i, id]);
  }
  const scalar = async (sql, ...params) => (await db.query(sql, params)).rows[0].value;
  const view = (id) => scalar("select library_snapshot($1) as value", id);
  const act = (id, op, target, copy = null) => scalar("select library_action($1,$2,$3,$4) as value", id, op, target, copy);

  assert.equal(await act(reader, "hold", books[0]), "held");
  const ref = (await view(reader)).items[0].id;
  assert.equal(await act(reader, "hold", books[0]), "held");
  assert.equal((await view(reader)).items[0].id, ref);
  assert.equal(await act(other, "hold", books[0]), "unavailable");
  assert.deepEqual((await view(other)).items, []);
  assert.equal(await act(other, "cancel", ref), "stale");
  assert.equal(await act(reader, "checkout", ref, "A0"), "forbidden");
  assert.equal(await act(staff, "checkout", ref, "A1"), "stale");
  await db.exec("update library_copies set pickup_by = now() - interval '1 second' where accession='A0'");
  assert.equal((await view(reader)).catalog[0].available, 1);
  assert.equal(await act(staff, "checkout", ref, "A0"), "stale");
  assert.equal(await act(other, "hold", books[0]), "held");
  const newRef = (await view(other)).items[0].id;
  assert.notEqual(newRef, ref);
  assert.equal(await act(reader, "cancel", ref), "stale");
  assert.equal(await act(staff, "checkout", newRef, "A0"), "issued");
  assert.equal(await act(other, "cancel", newRef), "stale");
  assert.equal(await act(other, "hold", books[0]), "borrowed");
  const due = (await view(other)).items[0].due;
  assert.equal(await act(other, "renew", newRef), "renewed");
  assert.equal(await act(other, "renew", newRef), "renewed");
  assert.equal(Date.parse((await view(other)).items[0].due) - Date.parse(due), 14 * 86400000);
  await db.exec("update library_copies set due_on = current_date - 2 where accession='A0'");
  assert.equal(await act(other, "renew", newRef), "overdue");
  for (const book of books.slice(1, 6)) assert.equal(await act(other, "hold", book), "held");
  assert.equal(await act(other, "hold", books[6]), "limit");

  // Account deletion releases holds, never an unreturned physical copy.
  await db.exec("reset role");
  await db.query("delete from profiles where id=$1", [other]);
  await db.exec("set role service_role");
  assert.equal((await view(reader)).catalog[0].available, 0);
  assert.equal((await view(reader)).catalog[1].available, 1);
  assert.equal(await act(staff, "return", newRef, "A0"), "returned");
  assert.equal(await act(staff, "hold", books[0]), "held");
  const self = (await view(staff)).items[0].id;
  assert.equal(await act(staff, "checkout", self, "A0"), "forbidden");
  assert.equal(await act(staff, "cancel", self), "cancelled");
});
