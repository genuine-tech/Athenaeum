import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { validateInventoryCsv } from "../lib/inventory-csv.ts";

test("print inventory in PostgreSQL", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const admin = randomUUID(), other = randomUUID(), student = randomUUID(), faculty = randomUUID();
  await db.exec(`
    create role service_role bypassrls;
    create role authenticated;
    create role anon;
    create table profiles (id uuid primary key, role text not null);
    create table subjects (code text);
    insert into subjects values ('CS101');
    grant select, update on profiles to service_role;
    grant select on subjects to service_role;
  `);
  await db.query("insert into profiles values ($1,'admin'), ($2,'admin'), ($3,'student'), ($4,'faculty')",
    [admin, other, student, faculty]);
  for (const migration of ["0006_library_circulation", "0007_library_inventory"])
    await db.exec(await readFile("supabase/migrations/" + migration + ".sql", "utf8"));

  const scalar = async (sql, ...params) => (await db.query(sql, params)).rows[0].value;
  const apply = (input, revision = null, actor = admin) =>
    scalar("select library_inventory($1, $2::jsonb, $3) as value", actor, JSON.stringify(input), revision);
  const snapshot = () => scalar("select library_snapshot($1) as value", student);
  const source = validateInventoryCsv([
    "isbn,accession,title,authors,category,course_code,call_no,rack",
    "0306406152,001,Example,Author,Physics,CS101,P-11,Rack A",
    "9780306406157,002,Example,Author,Physics,CS101,P-11,Rack A",
  ].join("\n"));
  assert.deepEqual(source.issues, []);
  const { inputs } = source;

  await t.test("direct browser roles and non-admin accounts cannot import", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      await assert.rejects(apply(inputs), /permission denied/);
    }
    await db.exec("set role service_role");
    for (const id of [student, faculty, randomUUID(), null]) {
      assert.equal((await apply(inputs, null, id)).state, "forbidden");
    }
    assert.equal((await apply([])).state, "invalid");
    assert.equal((await apply([inputs[0], inputs[0]])).state, "invalid");
    assert.equal((await apply(Array(201).fill(inputs[0]))).state, "invalid");
  });

  await t.test("preview is read-only and binds the account, file and metadata", async () => {
    const { state, revision, entries } = await apply(inputs);
    assert.equal(state, "review");
    assert.match(revision, /^[0-9a-f]{64}$/);
    assert.deepEqual(entries.map(x => x.action), ["create", "create"]);
    assert.equal((await apply(inputs, revision, other)).state, "changed");
    assert.equal((await apply(inputs.slice(0, 1), revision)).state, "changed");
    assert.equal((await apply(inputs.map(x => ({ ...x, rack: "B" })), revision)).state, "changed");
    assert.deepEqual((await snapshot()).catalog, []);
    await db.query("update profiles set role='student' where id=$1", [admin]);
    assert.equal((await apply(inputs, revision)).state, "forbidden");
    await db.query("update profiles set role='admin' where id=$1", [admin]);
    assert.deepEqual(await apply(inputs, revision), { state: "applied", added: 2 });
    const view = await snapshot();
    assert.equal(view.catalog.length, 1);
    assert.equal(view.catalog[0].available, 2);
    assert.equal((await apply(inputs, revision)).state, "changed");
  });

  await t.test("a repeat import skips reserved and borrowed copies without exposing a reader", async () => {
    const book = (await snapshot()).catalog[0].id;
    const act = (actor, action, target, accession = null) =>
      scalar("select library_action($1,$2,$3,$4) as value", actor, action, target, accession);
    assert.equal(await act(student, "hold", book), "held");
    const hold = (await snapshot()).items[0];
    assert.equal(await act(faculty, "checkout", hold.id, hold.accession), "issued");
    assert.equal(await act(other, "hold", book), "held");
    const before = await snapshot();
    const result = await apply(inputs);
    assert.deepEqual(result.entries.map(x => x.action), ["skip", "skip"]);
    for (const sensitive of [student, other, hold.id, "reader_id", "pickup_by", "due_on"])
      assert.ok(!JSON.stringify(result).includes(sensitive));
    assert.equal((await apply(inputs, result.revision)).added, 0);
    assert.deepEqual(await snapshot(), before);
    const more = [{ line: 2, book_id: book, accession: "003" }];
    const plan = await apply(more);
    assert.equal(plan.entries[0].action, "add");
    assert.equal((await apply(more, plan.revision)).added, 1);
    assert.equal((await snapshot()).catalog[0].available, 1);
  });

  await t.test("conflicts report the exact line and block all writes", async () => {
    const missing = randomUUID();
    const batch = [
      { ...inputs[0], line: 2, accession: "004" },
      { line: 3, accession: "005", book_id: missing },
      { ...inputs[0], line: 4, accession: "006", course_code: "CS999" },
      { ...inputs[0], line: 5, accession: "007", title: "Changed" },
      { ...inputs[0], line: 6, accession: "001", isbn: "9780804429573", isbn10: "080442957X" },
    ];
    const result = await apply(batch, "unknown");
    assert.equal(result.state, "issues");
    assert.deepEqual(result.issues.map(e => e.line), [3, 4, 5, 6]);
    assert.equal((await snapshot()).catalog[0].total, 3);
  });

  await t.test("legacy ISBNs match by check digit, ambiguous records require a title selection", async () => {
    const draft = [{ ...inputs[0], isbn: "9780804429573", isbn10: "080442957X", accession: "SHORT" }];
    await db.exec(`
      insert into library_books(isbn,title,authors,category,course_code,call_no,rack)
      values ('0-8044-2957-x','Example','Author','Physics','CS101','P-11','Rack A')
    `);
    const preview = await apply(draft);
    assert.equal(preview.entries[0].action, "add");
    await db.exec(`
      insert into library_books(isbn,title,authors,category)
      values ('978-0804429573','Different','Author','Other')
    `);
    const conflict = await apply(draft, preview.revision);
    assert.equal(conflict.state, "issues");
    assert.match(conflict.issues[0].problem, /Multiple/);
  });

  await t.test("a full 200-row mixed batch preserves order and skips every row on replay", async () => {
    const csv = ["accession,isbn,title,authors,category,course_code,call_no,rack"];
    for (let n = 1; n <= 200; n++) {
      const number = String(n).padStart(3, "0");
      csv.push(n <= 100
        ? number + ",0306406152,Example,Author,Physics,CS101,P-11,Rack A"
        : number + ",9780262046305,Another title,Writer,Algorithms,CS101,A-12,Rack B");
    }
    const batch = validateInventoryCsv(csv.join("\n"));
    assert.deepEqual(batch.issues, []);
    const { entries, revision } = await apply(batch.inputs);
    assert.deepEqual(entries.map(row => row.accession), batch.inputs.map(row => row.accession));
    assert.equal(entries.filter(row => row.action === "skip").length, 3);
    assert.equal(entries.filter(row => row.action === "add").length, 97);
    assert.equal(entries.filter(row => row.action === "create").length, 100);
    assert.deepEqual(await apply(batch.inputs, revision), { state: "applied", added: 197 });
    const retry = await apply(batch.inputs);
    assert.equal(retry.entries.length, 200);
    assert.ok(retry.entries.every(row => row.action === "skip"));
    assert.equal((await apply(batch.inputs, retry.revision)).added, 0);
    const view = await snapshot();
    assert.equal(view.catalog.find(row => row.isbn === "9780262046305").total, 100);
    assert.equal(view.catalog.find(row => row.isbn === "9780306406157").available, 98);
  });

  await t.test("a conflicting second copy rolls back the first copy and its brand new edition", async () => {
    const batch = ["NEW", "COLLISION"].map((accession, i) => ({
      ...inputs[0], line: i + 2, accession, isbn: "9791090636071", isbn10: null,
    }));
    const before = await snapshot();
    const review = await apply(batch);
    // Deterministically exercise a write-time unique violation after planning.
    await db.exec(`
      reset role;
      create function simulate_collision() returns trigger language plpgsql as $$
      begin
        if new.accession = 'COLLISION' then raise unique_violation; end if;
        return new;
      end $$;
      create trigger test_collision before insert on library_copies
        for each row execute function simulate_collision();
      set role service_role;
    `);
    assert.equal((await apply(batch, review.revision)).state, "changed");
    assert.deepEqual(await snapshot(), before);
    assert.equal(await scalar("select count(*)::int as value from library_copies where accession='NEW'"), 0);
  });
});
