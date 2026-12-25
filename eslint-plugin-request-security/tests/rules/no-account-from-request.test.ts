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
    { code: "load(other.body.accountId);" }
  ],
  invalid: [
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
