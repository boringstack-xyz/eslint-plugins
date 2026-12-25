import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import { DEFAULT_REQUEST_NAMES, isRequestPart } from "../utils/request";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "request-spread-first";

export interface RequestSpreadFirstOptions {
  readonly requestNames?: readonly string[];
}

type RuleOptions = [RequestSpreadFirstOptions];
type MessageIds = "overrides";

const names: JSONSchema4 = {
  type: "array",
  items: { type: "string", minLength: 1 },
  uniqueItems: true
};

const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: { requestNames: names }
};

/**
 * In an object the last value wins. `{ accountId, ...req.body }` lets the
 * caller send an `accountId` of their own, past every check on ours.
 */
export const requestSpreadFirstRule = createRule<RuleOptions, MessageIds>({
  name: RULE_NAME,
  meta: {
    type: "problem",
    docs: {
      description: "What the server sets comes after what the request sent"
    },
    schema: [optionSchema],
    messages: {
      overrides:
        "The request can replace `{{key}}`. Spread it first, and put what the server sets after it."
    }
  },
  defaultOptions: [{}],
  create(context, [options]) {
    const requestNames = new Set(options.requestNames ?? DEFAULT_REQUEST_NAMES);

    return {
      SpreadElement(node) {
        const { parent } = node;

        if (
          parent.type !== AST_NODE_TYPES.ObjectExpression ||
          !isRequestPart(node.argument, requestNames)
        ) {
          return;
        }

        const before = parent.properties
          .slice(0, parent.properties.indexOf(node))
          .find(
            (property): property is TSESTree.Property =>
              property.type === AST_NODE_TYPES.Property
          );

        if (before) {
          context.report({
            node,
            messageId: "overrides",
            data: { key: context.sourceCode.getText(before.key) }
          });
        }
      }
    };
  }
});
