import { RULE_NAME, noUnsafeCsvRule } from "../../src/rules/no-unsafe-csv";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, noUnsafeCsvRule, {
  valid: [
    { code: "Papa.unparse(rows, { escapeFormulae: true });" },
    {
      code: "const o = { escapeFormulae: true }; unparse(rows, { ...o, header: false });"
    },
    {
      code: "Papa.unparse(rows, CSV_OPTIONS);",
      options: [{ safeOptions: ["CSV_OPTIONS"] }]
    },
    { code: "Papa.parse(text);" }
  ],
  invalid: [
    { code: "Papa.unparse(rows);", errors: [{ messageId: "formulas" }] },
    {
      code: "unparse(rows, { header: true });",
      errors: [{ messageId: "formulas" }]
    },
    {
      code: "unparse(rows, { escapeFormulae: false });",
      errors: [{ messageId: "formulas" }]
    },
    {
      code: "const o = { escapeFormulae: true }; unparse(rows, { ...o, escapeFormulae: false });",
      errors: [{ messageId: "formulas" }]
    }
  ]
});
