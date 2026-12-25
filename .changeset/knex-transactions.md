---
"@boring-stack-pkg/eslint-plugin-db-transactions": minor
---

Knex support. New rule `no-outer-handle-in-transaction`: whatever opened a transaction must not be used inside it, for reads as well as writes. The other two rules now also know `this.db`, `db("table").insert()` and `.del()`.
