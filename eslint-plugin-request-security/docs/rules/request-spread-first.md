# request-spread-first

What the server sets comes after what the request sent.

## Why

In an object the last value wins. `{ accountId, ...req.body }` lets the caller send an `accountId` of their own.

## Options

```ts
{
  requestNames?: string[]; // default: ["req", "request"]
}
```

## Examples

Invalid:

```ts
save({ accountId, ...req.body });
```

Valid:

```ts
save({ ...req.body, accountId });
```

## What it doesn't see

A body that was first stored in a variable: `const { body } = req; save({ accountId, ...body })`.
