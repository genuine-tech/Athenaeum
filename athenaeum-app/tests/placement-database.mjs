import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function exercisePlacements(db, t) {
  const query = async (sql, params) => (await db.query(sql, params)).rows;
  await db.exec("reset role");
  const account = async role => (await query(
    "insert into auth.users(id,email,raw_app_meta_data) values(gen_random_uuid(),$1,$2) returning id",
    [randomUUID() + "@example.invalid", JSON.stringify({ campus_role: role })]))[0].id;
  const first = await account("student"), second = await account("student"), staff = await account("faculty");
  await db.exec("set role service_role");
  const create = async (status, offset = "1 day") => (await query(
    `insert into placement_drives(company_name,role,ctc,location,deadline,status)
     values ('Test','Intern','Test','Campus',now()+$1::interval,$2) returning id`, [offset, status]))[0].id;
  const apply = async (student, drive) => (await query(
    "select apply_for_placement($1,$2) as receipt", [student, drive]))[0].receipt;

  await t.test("a retry keeps its receipt, timestamp and recruiter status after close", async () => {
    const id = await create("closing_soon");
    const original = await apply(first, id);
    assert.equal(original.created, true);
    assert.equal(original.status, "applied");
    assert.equal((await apply(first, id)).id, original.id);
    await query("update placement_applications set status='shortlisted_oa' where id=$1", [original.id]);
    await query("update placement_drives set status='completed' where id=$1", [id]);
    assert.deepEqual(await apply(first, id), { ...original, created: false, status: "shortlisted_oa" });
    assert.equal(await apply(second, id), null);
    assert.equal((await query("select id from placement_applications where drive_id=$1", [id])).length, 1);
  });

  await t.test("missing, inactive and expired drives cannot accept applications", async () => {
    for (const id of [randomUUID(), await create("in_progress"), await create("open", "-1 minute"), await create(null)])
      assert.equal(await apply(first, id), null);
  });

  await t.test("students receive distinct receipts and direct client calls are denied", async () => {
    const id = await create("open");
    await assert.rejects(apply(staff, id), { code: "42501" });
    assert.notEqual((await apply(first, id)).id, (await apply(second, id)).id);
    for (const role of ["anon", "authenticated"]) {
      await db.exec("reset role; set role " + role);
      await assert.rejects(apply(first, id), { code: "42501" });
    }
  });
}
