import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import {
  calleeName,
  constInit,
  returnedExpressions,
  unwrap
} from "../utils/ast";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "no-unsafe-sql";

export interface NoUnsafeSqlOptions {
  /** Helpers that check or quote what they return. */
  readonly safeCalls?: readonly string[];
  /** Variables that never hold a request value, such as the session's account. */
  readonly safeNames?: readonly string[];
}

type RuleOptions = [NoUnsafeSqlOptions];
type MessageIds = "unsafe";

const names: JSONSchema4 = {
  type: "array",
  items: { type: "string", minLength: 1 },
  uniqueItems: true
};

const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: { safeCalls: names, safeNames: names }
};

/** Text that only appears in SQL, so prose and URLs aren't checked. */
const SQL_TEXT =
  /\bSELECT\s|\bINSERT\s+INTO\b|\bDELETE\s+FROM\b|\bMERGE\s+(?:INTO\s+)?`|\bEXECUTE\s+IMMEDIATE\b|\b(?:FROM|JOIN|UPDATE)\s+[`(]|^\s*(?:AND|OR|WHERE|HAVING|GROUP BY|ORDER BY|LIMIT|QUALIFY)\s/m;
const CONSTANT_NAME = /^[A-Z][A-Z\d_]*$/;
const ARITHMETIC = new Set(["-", "*", "/", "%"]);
/** Results of these are numbers, which SQL can't read as anything else. */
const NUMERIC_CALLS = new Set(["Number", "parseFloat", "parseInt"]);

/**
 * A value written into SQL text is SQL. Values are bound as parameters; a
 * column, a table or a direction comes from a constant or an approved helper.
 * Tagged templates are left alone: the tag binds their values.
 */
export const noUnsafeSqlRule = createRule<RuleOptions, MessageIds>({
  name: RULE_NAME,
  meta: {
    type: "problem",
    docs: {
      description:
        "SQL text holds only constants and the output of approved helpers; values are bound"
    },
    schema: [optionSchema],
    messages: {
      unsafe:
        "`{{part}}` is written into SQL text. Bind it as a parameter, or build an identifier with an approved helper (`safeCalls`)."
    }
  },
  defaultOptions: [{}],
  create(context, [options]) {
    const { sourceCode } = context;
    const safeCalls = new Set(options.safeCalls);
    const safeNames = new Set(options.safeNames);

    // `seen` holds the names being resolved, so a cycle ends.
    function isSafe(
      expression: TSESTree.Node,
      seen: ReadonlySet<string> = new Set()
    ): boolean {
      const node = unwrap(expression);
      const all = (parts: readonly TSESTree.Node[]): boolean =>
        parts.every((part) => isSafe(part, seen));

      switch (node.type) {
        case AST_NODE_TYPES.Literal:
          return true;
        case AST_NODE_TYPES.TemplateLiteral:
          return all(node.expressions);
        case AST_NODE_TYPES.ConditionalExpression:
          return all([node.consequent, node.alternate]);
        case AST_NODE_TYPES.LogicalExpression:
          return node.operator === "&&"
            ? isSafe(node.right, seen)
            : all([node.left, node.right]);
        case AST_NODE_TYPES.BinaryExpression:
          return ARITHMETIC.has(node.operator) || all([node.left, node.right]);
        case AST_NODE_TYPES.MemberExpression:
          return isConstantMember(node);
        case AST_NODE_TYPES.CallExpression: {
          const name = calleeName(node) ?? "";

          if (safeCalls.has(name) || NUMERIC_CALLS.has(name)) {
            return true;
          }

          const returned = returnedExpressions(sourceCode, node);

          return (
            returned !== undefined &&
            returned.length > 0 &&
            !seen.has(name) &&
            returned.every((value) => isSafe(value, new Set([...seen, name])))
          );
        }
        case AST_NODE_TYPES.Identifier: {
          if (CONSTANT_NAME.test(node.name) || safeNames.has(node.name)) {
            return true;
          }

          const init = seen.has(node.name)
            ? undefined
            : constInit(sourceCode, node);

          return (
            init !== undefined && isSafe(init, new Set([...seen, node.name]))
          );
        }
        default:
          return false;
      }
    }

    return {
      TemplateLiteral(node) {
        if (
          node.parent.type === AST_NODE_TYPES.TaggedTemplateExpression ||
          !node.quasis.some((quasi) => SQL_TEXT.test(quasi.value.raw))
        ) {
          return;
        }

        for (const part of node.expressions) {
          if (!isSafe(part)) {
            context.report({
              node: part,
              messageId: "unsafe",
              data: { part: sourceCode.getText(part).slice(0, 80) }
            });
          }
        }
      }
    };
  }
});

/** `COLUMNS.name`, `config.TABLE` or `rows.length`. */
function isConstantMember(node: TSESTree.MemberExpression): boolean {
  if (node.computed || node.property.type !== AST_NODE_TYPES.Identifier) {
    return false;
  }

  return (
    CONSTANT_NAME.test(node.property.name) ||
    node.property.name === "length" ||
    (node.object.type === AST_NODE_TYPES.Identifier &&
      CONSTANT_NAME.test(node.object.name))
  );
}
