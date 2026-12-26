import {
  RULE_NAME,
  noAccountFromRequestRule
} from "../../src/rules/no-account-from-request";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, noAccountFromRequestRule, {
  valid: [
    { code: "const { accountId } = req.session;" },
    { code: "load(req.params.id);" },
    {
      code: "load(req.query.accountId);",
      options: [{ accountKeys: ["slug"] }]
    },
    { code: "load(other.body.accountId);" },
    {
      code: "const id = oneOf(req.body?.accountId, linked);",
      options: [{ checks: ["oneOf"] }]
    },
    {
      code: "accounts.leave(user, req.query.accountId!);",
      options: [{ checks: ["leave"] }]
    }
  ],
  invalid: [
    {
      code: "load(req.body.accountId);",
      options: [{ checks: ["oneOf"] }],
      errors: [{ messageId: "claimed" }]
    },
    {
      code: "oneOf({ id: req.body.accountId });",
      options: [{ checks: ["oneOf"] }],
      errors: [{ messageId: "claimed" }]
    },
    {
      code: "const { accountId } = req.body; oneOf(accountId);",
      options: [{ checks: ["oneOf"] }],
      errors: [{ messageId: "claimed" }]
    },
    { code: "load(req.params.accountId);", errors: [{ messageId: "claimed" }] },
    {
      code: "const { accountId: id } = req.body;",
      errors: [{ messageId: "claimed" }]
    },
    {
      code: "load((req.body as { accountId: string }).accountId);",
      errors: [{ messageId: "claimed" }]
    },
    {
      code: 'load(request.query["tenantId"]);',
      errors: [{ messageId: "claimed" }]
    },
    { code: "load(req.body?.accountId);", errors: [{ messageId: "claimed" }] },
    {
      code: "const { slug } = ctx.query;",
      options: [
        {
          accountKeys: ["slug"],
          requestNames: ["ctx"],
          suggestion: "Use the session."
        }
      ],
      errors: [{ messageId: "claimed" }]
    }
  ]
});
