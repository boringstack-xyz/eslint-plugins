import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";

import {
  RULE_NAME,
  indexMustReexportDefaultRule
} from "../../src/rules/indexMustReexportDefault";
import { ruleTester } from "../test-utils/ruleTester";

// The rule looks for the component's file next to the index
const root = mkdtempSync(join(tmpdir(), "reexport-"));
mkdirSync(join(root, "Card"));
writeFileSync(join(root, "Card", "Card.tsx"), "");
afterAll(() => rmSync(root, { recursive: true }));

const filename = join(root, "Card", "index.ts");
const mustReexport = {
  messageId: "mustReexport" as const,
  data: { statement: 'export { default as Card } from "./Card";' }
};

ruleTester.run(RULE_NAME, indexMustReexportDefaultRule, {
  valid: [
    {
      code: 'export { default as Card } from "./Card"; export * from "./Card.types";',
      filename
    },
    // Wherever it stands among the other names
    {
      code: 'export { useCard, default as Card } from "./Card";',
      filename
    },
    // No component file, so not a component's folder
    { code: 'export * from "./helpers";', filename: "src/helpers/index.ts" }
  ],
  invalid: [
    {
      code: 'export * from "./Card.types";',
      filename,
      errors: [mustReexport]
    },
    {
      code: 'export { Card } from "./Card";',
      filename,
      errors: [mustReexport]
    },
    {
      code: 'const a = 1; export { default as Card } from "./Card";',
      filename,
      errors: [{ messageId: "unexpectedStatement" }]
    }
  ]
});
