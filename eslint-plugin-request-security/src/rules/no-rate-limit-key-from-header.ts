import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import { descendants, nameOf } from "../utils/ast";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "no-rate-limit-key-from-header";

export interface NoRateLimitKeyFromHeaderOptions {
  readonly keyFunctions?: readonly string[];
}

type RuleOptions = [NoRateLimitKeyFromHeaderOptions];
type MessageIds = "claimed";

const names: JSONSchema4 = {
  type: "array",
  items: { type: "string", minLength: 1 },
  uniqueItems: true
};

const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: { keyFunctions: names }
};

const DEFAULT_KEY_FUNCTIONS: readonly string[] = ["keyGenerator"];

export const noRateLimitKeyFromHeaderRule = createRule<RuleOptions, MessageIds>(
  {
    name: RULE_NAME,
    meta: {
      type: "problem",
      docs: {
        description: "A rate limit isn't counted by something the caller sends"
      },
      schema: [optionSchema],
      messages: {
        claimed:
          "A header is only what the caller claims, so a limit keyed on it is easy to dodge, or to use up for someone else. Key it on the session or the client address."
      }
    },
    defaultOptions: [{}],
    create(context, [options]) {
      const { sourceCode } = context;
      const keyFunctions = new Set(
        options.keyFunctions ?? DEFAULT_KEY_FUNCTIONS
      );

      function readsHeaders(root: TSESTree.Node): boolean {
        for (const node of descendants(sourceCode, root)) {
          const isHeaders =
            node.type === AST_NODE_TYPES.MemberExpression
              ? nameOf(node.property, node.computed) === "headers"
              : node.type === AST_NODE_TYPES.Property &&
                node.parent.type === AST_NODE_TYPES.ObjectPattern &&
                nameOf(node.key, node.computed) === "headers";

          if (isHeaders) {
            return true;
          }
        }

        return false;
      }

      return {
        Property(node) {
          if (
            node.parent.type === AST_NODE_TYPES.ObjectExpression &&
            keyFunctions.has(nameOf(node.key, node.computed) ?? "") &&
            readsHeaders(node.value)
          ) {
            context.report({ node, messageId: "claimed" });
          }
        }
      };
    }
  }
);
