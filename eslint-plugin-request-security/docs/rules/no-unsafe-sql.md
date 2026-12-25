# no-unsafe-sql

SQL text holds only constants and the output of approved helpers.

## Why

A value written into SQL text is SQL. Bind it as a parameter instead. Tagged templates (`` sql`...` ``) are left alone, because the tag binds their values.

## Options

```ts
{
  safeCalls?: string[]; // helpers that check or quote what they return
  safeNames?: string[]; // variables that never hold a request value
}
```

## Examples

Invalid:

```ts
const query = `SELECT * FROM users WHERE name = '${name}'`;
```

Valid:

```ts
const query = "SELECT * FROM users WHERE name = @name";
const page = `SELECT * FROM users LIMIT ${Number(limit)}`;
```

## What it doesn't see

SQL built with `+` instead of a template isn't checked.
