import {
  RULE_NAME,
  noRateLimitKeyFromHeaderRule
} from "../../src/rules/no-rate-limit-key-from-header";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, noRateLimitKeyFromHeaderRule, {
  valid: [
    { code: "const r = { keyGenerator: (req: R) => req.session.accountId };" },
    { code: "const r = { handler: (req: R) => req.headers.a };" }
  ],
  invalid: [
    {
      code: 'const r = { keyGenerator: (req: R) => req.headers["x-account-id"] };',
      errors: [{ messageId: "claimed" }]
    },
    {
      code: "const r = { keyGenerator: ({ headers }: R) => headers.a };",
      errors: [{ messageId: "claimed" }]
    }
  ]
});
