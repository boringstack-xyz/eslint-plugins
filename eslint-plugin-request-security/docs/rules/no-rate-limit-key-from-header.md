# no-rate-limit-key-from-header

A rate limit isn't counted by something the caller sends.

## Why

A header is easy to change, so a limit keyed on it is easy to dodge, or to use up for someone else.

## Options

```ts
{
  keyFunctions?: string[]; // default: ["keyGenerator"]
}
```

## Examples

Invalid:

```ts
const limit = { keyGenerator: (req) => req.headers["x-account-id"] };
```

Valid:

```ts
const limit = { keyGenerator: (req) => req.session.accountId };
```

## What it doesn't see

A key function that is declared elsewhere and passed by name.
