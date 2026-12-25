import {
  RULE_NAME,
  routeMustCheckPermissionRule
} from "../../src/rules/route-must-check-permission";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, routeMustCheckPermissionRule, {
  valid: [
    {
      code: 'fastify.get("/x", { preHandler: req => checkAdmin(req), handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    },
    {
      code: 'fastify.get("/x", { onRequest: [checkMember], handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    },
    {
      code: 'fastify.put("/x", { preHandler: async req => { await checkMember(req); await checkOwner(req, "report"); }, handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    },
    {
      code: 'fastify.addHook("preHandler", checkAdmin); fastify.put("/x", { handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    },
    {
      code: 'fastify.put("/x", { handler }); fastify.addHook("preHandler", checkAdmin);',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    },
    {
      code: 'const check = async (req: R) => { await checkAdmin(req); }; fastify.get("/x", { preHandler: req => check(req), handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    },
    {
      code: 'fastify.get("/x", { handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"],
          openRoutes: { "api/x.router.ts GET /x": "Lists public plans" }
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    },
    {
      code: 'fastify.put("/x", { preHandler: checkMember, handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"],
          openChanges: { "api/x.router.ts PUT /x": "Own preference" }
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    },
    {
      code: 'cache.get("/x", { handler }); app.get("name");',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts"
    }
  ],
  invalid: [
    {
      code: 'fastify.get("/x", { schema: {}, handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "missing" }]
    },
    {
      code: 'fastify.get("/x", handler);',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "missing" }]
    },
    {
      code: 'fastify.post("/x", { preHandler: log }, handler);',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "missing" }]
    },
    {
      code: 'fastify.route({ method: "GET", url: "/x", handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "missing" }]
    },
    {
      code: 'fastify.get("/x", { preHandler: req => { /* checkAdmin(req) */ log("checkAdmin"); }, handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "missing" }]
    },
    {
      code: 'fastify.get("/x", { handler: req => checkAdmin(req) });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "missing" }]
    },
    {
      code: 'fastify.addHook("onSend", checkAdmin); fastify.get("/x", { handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "missing" }]
    },
    {
      code: 'fastify.delete("/x", { preHandler: req => checkMember(req), handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "openChange" }]
    },
    {
      code: 'fastify.route({ method: ["GET", "PUT"], url: "/x", preHandler: checkMember, handler });',
      options: [
        {
          permissionChecks: ["checkAdmin"],
          everyRoleChecks: ["checkMember"],
          ownershipChecks: ["checkOwner"]
        }
      ],
      filename: "/repo/src/api/x.router.ts",
      errors: [{ messageId: "openChange" }]
    }
  ]
});
