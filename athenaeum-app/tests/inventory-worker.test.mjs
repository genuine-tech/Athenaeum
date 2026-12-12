import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { synchronize, deliveryHistory } from "../scripts/inventory-sync.mjs";

test("successive library exports preserve loans, recover from errors and respect revocation", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role service_role bypassrls;
    create role anon;
    create role authenticated;
    create table profiles(id uuid primary key, role text);
    create table subjects(code text);
    grant select, update on profiles to service_role;
    grant select on subjects to service_role;
  `);
  const admin = randomUUID(), reader = randomUUID();
  await db.query("insert into profiles values ($1, 'admin'), ($2, 'student')", [admin, reader]);
  for (const name of ["0006_library_circulation", "0007_library_inventory"]) {
    await db.exec(await readFile("supabase/migrations/" + name + ".sql", "utf8"));
  }
  await db.exec("set role service_role");
  const scalar = async (sql, params) => (await db.query(sql, params)).rows[0].value;
  const rpc = (rows, revision) => scalar("select library_inventory($1, $2, $3) as value",
    [admin, JSON.stringify(rows), revision]);
  const snapshot = () => scalar("select library_snapshot($1) as value", [reader]);
  const history = deliveryHistory();
  const cycle = (numbers, apply = true) => synchronize({
    read: () => "accession,isbn,title,authors,category\n" +
      numbers.map(n => n + ",0306406152,Book,Writer,Science").join("\n"),
    rpc, history, apply, maxAdd: 2,
  });

  assert.equal((await cycle(["001"], false)).state, "preview");
  assert.equal((await snapshot()).catalog.length, 0);
  assert.equal((await cycle(["001"])).state, "applied");
  const title = (await snapshot()).catalog[0].id;
  await scalar("select library_action($1,'hold',$2) as value", [reader, title]);
  const reference = (await snapshot()).items[0].id;
  await scalar("select library_action($1,'checkout',$2,'001') as value", [admin, reference]);
  const loan = (await snapshot()).items[0];
  assert.ok(loan.due);
  assert.equal((await cycle(["001", "002"])).copies, 1);
  assert.equal((await cycle(["003", "003"])).state, "blocked");
  assert.equal((await cycle(["003", "004", "005"])).state, "limit");
  assert.equal((await cycle(["002"])).absentSincePrevious, 1);
  assert.equal((await cycle(["001", "002"])).state, "current");
  await db.query("update profiles set role='student' where id=$1", [admin]);
  assert.equal((await cycle(["003"])).state, "forbidden");
  const final = await snapshot();
  assert.deepEqual(final.items, [loan]);
  assert.equal(final.catalog[0].available, 1);
  assert.equal(final.catalog[0].total, 2);
});
