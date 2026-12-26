# no-account-from-request

Signed-in routes take the account from the session, never from the request.

## Why

An account id in the query, the body or the path is only what the caller claims. Turn the rule off for routes that have their own authentication.

## Options

```ts
{
  accountKeys?: string[];  // default: ["accountId", "account_id", "organizationId", "tenantId", "workspaceId"]
  checks?: string[];       // functions that compare the claimed account with the session
  requestNames?: string[]; // default: ["req", "request"]
  suggestion?: string;     // default: "Read it from the session."
}
```

## Examples

Invalid:

```ts
const { accountId } = req.query;
```

Valid:

```ts
const { accountId } = req.session;
```

With `checks: ["oneOf"]`, for a user who may act on more than one account:

```ts
const accountId = oneOf(req.body.accountId, session.accountIds);
```

## What it doesn't see

A handler that destructures its request (`({ query }) => query.accountId`).
