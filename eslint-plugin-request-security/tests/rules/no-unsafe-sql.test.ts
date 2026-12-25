import { RULE_NAME, noUnsafeSqlRule } from "../../src/rules/no-unsafe-sql";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, noUnsafeSqlRule, {
  valid: [
    {
      code: "const q = `SELECT ${sanitize(name)} FROM \\`x.${slug}\\` WHERE a = @a`;",
      options: [{ safeCalls: ["sanitize"], safeNames: ["slug"] }]
    },
    {
      code: "const q = `SELECT * FROM t ${a.length > 0 ? 'WHERE b IN UNNEST(@a)' : ''}`;"
    },
    { code: "const q = `SELECT * FROM t LIMIT ${MAX_ROWS}`;" },
    { code: "const q = `SELECT * FROM t LIMIT ${Number(n)}`;" },
    { code: "const text = `Select ${name} from the list`;" },
    { code: "const q = sql`SELECT * FROM t WHERE a = ${a}`;" }
  ],
  invalid: [
    {
      code: "const q = `SELECT ${filters.group_by} AS g FROM t`;",
      errors: [{ messageId: "unsafe" }]
    },
    {
      code: "const q = `SELECT * FROM t WHERE a = '${req.query.a}'`;",
      errors: [{ messageId: "unsafe" }]
    },
    {
      code: "const f = (sortBy: string) => `ORDER BY ${sortBy} DESC`;",
      errors: [{ messageId: "unsafe" }]
    },
    {
      code: "const q = `SELECT * FROM \\`x.${dataset}\\``;",
      errors: [{ messageId: "unsafe" }]
    },
    {
      code: "const q = `AND ${column} IS NOT NULL`;",
      errors: [{ messageId: "unsafe" }]
    },
    {
      code: "const pick = (c: string) => c; const q = `SELECT ${pick(a)} FROM t`;",
      errors: [{ messageId: "unsafe" }]
    }
  ]
});
