// Runs only inside the disposable in-memory journey. Review decisions are fixtures.
import assert from "node:assert/strict";

export async function verifyAcademy({ db, read, val, as, owner, kid, foreignCoach }) {
  await db.exec("reset role");
  for (const user of [owner, foreignCoach]) {
    await db.query(
      "insert into public.content_reviewer_scopes(user_id,domain,locale,basis,granted_by) values ($1,'learn','he','Synthetic only',$2)",
      [user, owner],
    );
  }
  for (const slug of [
    "first_rally",
    "rotation_basics",
    "serve_receive",
    "roles",
    "attack_foundations",
  ]) {
    const texts = read("docs/academy/" + slug + ".json");
    const create = () =>
      val(
        "select public.create_learn_version(null,$1,'lesson','foundation',0,$2::jsonb,null,'[]','Synthetic only','{}') as v",
        [slug, texts],
      );
    await as(kid);
    await assert.rejects(create(), /Forbidden/);
    await as(owner);
    const id = await create();
    assert.ok(id);
    await assert.rejects(create(), /duplicate key/);
    const review = (locale) =>
      val("select public.review_learn_version($1,$2,'approved','') as v", [id, locale]);
    const submit = (locale, answers) =>
      val("select public.complete_learn_lesson($1,$2,$3) as v", [id, locale, answers]);
    await assert.rejects(review("he"), /Authors cannot review/);
    await as(kid);
    await assert.rejects(submit("he", [0, 1]), /Forbidden/);
    await as(foreignCoach);
    await assert.rejects(review("en"), /No reviewer scope/);
    assert.ok(await review("he"));
    await as(kid);
    await assert.rejects(submit("en", [0, 1]), /Forbidden/);
    await assert.rejects(submit("ru", [0, 1]), /Forbidden/);
    await assert.rejects(submit("he", [0]), /Answer every question/);
    assert.deepEqual(
      await submit(
        "he",
        JSON.parse(texts).he.quiz.map((q) => q.a),
      ),
      { correct: 2, total: 2 },
    );
  }
  await db.exec("reset role");
  console.log(
    "Academy: 5 synthetic drafts, no duplicate or self approval, locale gates and scoring passed",
  );
}
