import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import { calleeName, constInit, nameOf, unwrap } from "../utils/ast";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "no-unsafe-csv";

export interface NoUnsafeCsvOptions {
  /** Imported option objects known to set `escapeFormulae`. */
  readonly safeOptions?: readonly string[];
  readonly writers?: readonly string[];
}

type RuleOptions = [NoUnsafeCsvOptions];
type MessageIds = "formulas";

const names: JSONSchema4 = {
  type: "array",
  items: { type: "string", minLength: 1 },
  uniqueItems: true
};

const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: { safeOptions: names, writers: names }
};

const DEFAULT_WRITERS: readonly string[] = ["unparse"];

/** A spreadsheet runs a cell that starts like a formula. */
export const noUnsafeCsvRule = createRule<RuleOptions, MessageIds>({
  name: RULE_NAME,
  meta: {
    type: "problem",
    docs: { description: "CSV files are written with formulas escaped" },
    schema: [optionSchema],
    messages: {
      formulas:
        "Pass `escapeFormulae: true`: a value that starts like a formula would run in the reader's spreadsheet."
    }
  },
  defaultOptions: [{}],
  create(context, [options]) {
    const { sourceCode } = context;
    const safeOptions = new Set(options.safeOptions);
    const writers = new Set(options.writers ?? DEFAULT_WRITERS);

    function escapes(
      expression: TSESTree.Node | undefined,
      seen: ReadonlySet<string> = new Set()
    ): boolean {
      if (!expression) {
        return false;
      }

      const node = unwrap(expression);

      if (node.type === AST_NODE_TYPES.Identifier) {
        return (
          safeOptions.has(node.name) ||
          (!seen.has(node.name) &&
            escapes(constInit(sourceCode, node), new Set([...seen, node.name])))
        );
      }

      if (node.type !== AST_NODE_TYPES.ObjectExpression) {
        return false;
      }

      // The last value wins, so `{ ...safe, escapeFormulae: false }` is unsafe
      return node.properties.reduce((safe, property) => {
        if (property.type === AST_NODE_TYPES.SpreadElement) {
          return safe || escapes(property.argument, seen);
        }

        if (nameOf(property.key, property.computed) !== "escapeFormulae") {
          return safe;
        }

        return (
          property.value.type === AST_NODE_TYPES.Literal &&
          (property.value.value === true || "regex" in property.value)
        );
      }, false);
    }

    return {
      CallExpression(node) {
        if (
          writers.has(calleeName(node) ?? "") &&
          !node.arguments.slice(1).some((argument) => escapes(argument))
        ) {
          context.report({ node, messageId: "formulas" });
        }
      }
    };
  }
});
