# no-outer-handle-in-transaction

Inside a transaction, don't query through the handle that opened it.

## Why

`db.transaction(async trx => { await db("users").first(); })` runs that query on another connection. It doesn't see what the transaction changed, a write isn't rolled back with it, and when every connection in the pool waits for a second one, none of them continues.

The rule needs no list of names: whatever opened the transaction must not be used inside it. So it works for Knex, Drizzle, and anything else with `handle.transaction(callback)`. It covers reads as well as writes.

A subquery or raw value that is handed to the transaction's own query is fine, because it runs as part of that query.

## Options

```ts
{
  transactionMethod?: string;   // default: "transaction"
}
```

## Examples

Valid:

```ts
await this.db.transaction(async trx => {
  await trx("users").whereIn("id", this.db("old").select("id")).del();
});
```

Invalid:

```ts
await this.db.transaction(async trx => {
  const user = await this.db("users").first();
  await trx("events").insert({ user_id: user.id });
});
```
