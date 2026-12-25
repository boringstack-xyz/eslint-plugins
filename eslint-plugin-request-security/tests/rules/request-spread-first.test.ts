import {
  RULE_NAME,
  requestSpreadFirstRule
} from "../../src/rules/request-spread-first";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, requestSpreadFirstRule, {
  valid: [
    { code: "save({ ...request.body, accountId });" },
    { code: "save({ accountId, ...defaults });" },
    { code: "save([a, ...req.body]);" }
  ],
  invalid: [
    {
      code: "save({ accountId, ...request.body });",
      errors: [{ messageId: "overrides" }]
    },
    {
      code: "save({ id: req.params.id, ...req.body! });",
      errors: [{ messageId: "overrides" }]
    },
    {
      code: "save({ sourceId, ...req.query });",
      errors: [{ messageId: "overrides" }]
    }
  ]
});
