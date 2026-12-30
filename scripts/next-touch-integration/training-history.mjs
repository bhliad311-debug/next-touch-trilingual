import assert from "node:assert/strict";
import { existsSync } from "node:fs";
export async function verifyTraining({
  db,
  read,
  as,
  val,
  kid,
  child,
  adultAccount,
  adultAthlete,
  parent,
  owner,
  foreignCoach,
}) {
  await db.exec("reset role");
  await db.exec(read("drizzle/migrations/0045_staff_record_integrity.sql"));
  const path = "drizzle/migrations/0046_beta_smart_training.sql";
  const draft = read("docs/drafts/beta_smart_training.sql");
  if (existsSync(path)) assert.equal(read(path), draft);
  assert.equal(await val("select to_regclass('public.nt_training_weeks') as v"), null);
  await db.exec("BEGIN;\n" + draft + "\nCOMMIT;");
  const load = (id = child) => val("select public.nt_training_read($1) as v", [id]);
  const save = (
    rev = 0,
    base = 0,
    practice = null,
    end = null,
    skill = "serve",
    day = week,
    id = child,
  ) =>
    val("select public.nt_training_save($1,$2,$3,$4,$5,$6,$7) as v", [
      id,
      day,
      skill,
      rev,
      base,
      practice,
      end,
    ]);
  await db.exec("set role anon");
  await assert.rejects(load(), /permission denied/);
  await as(kid);
  await assert.rejects(db.query("select * from public.nt_training_weeks"), /permission denied/);
  await assert.rejects(
    val("select public.nt_training_scope($1) as v", [child]),
    /permission denied/,
  );
  const { week, rows } = await load();
  assert.deepEqual(rows, []);
  for (const args of [
    [0, 11],
    [0, 2, -1],
    [0, 3, 4, 11],
    [0, null],
    [0, 3, 4, 5, "bad"],
    [0, 3, 4, 5, "serve", "2000-01-02"],
  ])
    await assert.rejects(save(...args), /Invalid|Empty|Week changed/);
  assert.deepEqual((await save()).rows, [
    { week, skill: "serve", scores: [0, null, null], revision: 1 },
  ]);
  assert.deepEqual(await save(), await load());
  await assert.rejects(save(0, 3), /Conflict/);
  assert.deepEqual((await save(1, 6, 2, 10)).rows[0].scores, [6, 2, 10]);
  await as(kid);
  assert.equal((await load()).rows[0].revision, 2);
  await save(0, 3, null, null, "dig");
  assert.equal((await load()).rows.length, 2);
  await assert.rejects(load(adultAthlete), /Forbidden/);
  for (const who of [adultAccount, parent, owner, foreignCoach]) {
    await as(who);
    await assert.rejects(load(), /Forbidden/);
    await assert.rejects(save(), /Forbidden/);
  }
  await as(adultAccount);
  assert.deepEqual((await load(adultAthlete)).rows, []);
  await save(0, 6, null, null, "serve", week, adultAthlete);
  assert.deepEqual((await save(1, null, null, null, "serve", week, adultAthlete)).rows[0].scores, [
    null,
    null,
    null,
  ]);
  await db.exec("reset role");
  await db.query(
    "update public.nt_training_weeks set week_start=week_start-case when skill='dig' then 56 else 7 end where athlete=$1",
    [child],
  );
  await as(kid);
  assert.equal((await load()).rows.length, 1);
  const after = await save();
  assert.equal(after.rows.length, 2);
  assert.equal(after.rows[1].revision, 2);
  console.log(
    "Smart Training: self-only, zero, retry, scope, rollover, eight-week range, stale and invalid input passed",
  );
  return async (restored) => {
    await as(kid);
    if (restored) assert.deepEqual((await load()).rows, []);
    else {
      await assert.rejects(load(), /Forbidden/);
      await assert.rejects(save(), /Forbidden/);
    }
  };
}
