import {
  RULE_NAME,
  noOuterHandleInTransactionRule
} from "../../src/rules/no-outer-handle-in-transaction";
import { ruleTester } from "../test-utils/ruleTester";

const inside = (body: string, handle = "this.client"): string =>
  `class S { save() { return ${handle}.transaction(async trx => { ${body} }); } }`;
const errors = [{ messageId: "outerHandle" as const }];

ruleTester.run(RULE_NAME, noOuterHandleInTransactionRule, {
  valid: [
    inside('await trx("users").insert(user);'),
    inside("await tx.insert(users).values({});", "db"),
    // Another store, and the same handle after the transaction
    inside("await this.cache.del(key);"),
    'async function f() { await db.transaction(async trx => { await trx("a").del(); }); await db("b").del(); }',
    // Runs as part of the transaction's own query
    inside(
      'await trx("a").whereIn("id", this.client("b").select("id")).update({ at: this.client.fn.now() });'
    ),
    inside('await trx("a").update({ n: this.client.raw("n + 1") });'),
    // The name means the transaction here
    "db.transaction(async db => { await db.insert(users); });",
    // Without a callback there is no block to look into
    "async function f() { const trx = await db.transaction(); await db.insert(users); }"
  ],
  invalid: [
    { code: inside('await this.client("users").insert(user);'), errors },
    { code: inside("await db.insert(users).values({});", "db"), errors },
    // Reads miss the transaction's own changes
    { code: inside('const row = await this.client("users").first();'), errors },
    { code: inside('await this.client.raw("DELETE FROM users");'), errors },
    { code: inside('return this.client("users").del();'), errors },
    {
      code: inside('await Promise.all([trx("a").del(), this.client("b").del()]);'),
      errors
    },
    // Awaited first, then handed over: that ran outside
    {
      code: inside(
        'await trx("a").insert({ id: await this.client("b").first() });'
      ),
      errors
    },
    // In a function within the callback, and a transaction within one
    {
      code: inside('await Promise.all(ids.map(id => this.client("a").where({ id }).del()));'),
      errors
    },
    {
      code: inside('await this.client.transaction(async inner => { await inner("a").del(); });'),
      errors
    },
    {
      code: "db.begin(async trx => { await db.insert(users); });",
      options: [{ transactionMethod: "begin" }],
      errors
    }
  ]
});
