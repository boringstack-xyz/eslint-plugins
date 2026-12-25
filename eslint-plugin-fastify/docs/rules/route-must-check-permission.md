# route-must-check-permission

Every signed-in route names the permission it needs.

## Why

Being signed in is not permission. The check must run in `onRequest`, `preValidation` or `preHandler`, on the route or on the server. A check in a helper of the same file counts; a comment or a string doesn't.

## Options

```ts
{
  permissionChecks?: string[]; // default: ["requireAbility", "requirePermission"]
  everyRoleChecks?: string[];  // checks every role passes: not enough for DELETE, PATCH or PUT
  ownershipChecks?: string[];  // checks that make those enough again
  openRoutes?: Record<string, string>;  // "api/plans.router.ts GET /plans": "the reason"
  openChanges?: Record<string, string>; // the same, for changes every role may make
  serverNames?: string[];      // default: ["app", "fastify"]
}
```

## Examples

Invalid:

```ts
fastify.get("/users", { handler });
fastify.delete("/users/:id", { preHandler: checkMember, handler }); // every role passes
```

Valid:

```ts
fastify.get("/users", { preHandler: checkMember, handler });
fastify.delete("/users/:id", { preHandler: checkAdmin, handler });
```

## What it doesn't see

Whether the check is right, or what it does with the result. It sees that a check is named, not that it refuses anyone.
