import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import { nameOf } from "../utils/ast";
import { DEFAULT_REQUEST_NAMES, isRequestPart } from "../utils/request";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "no-account-from-request";

export interface NoAccountFromRequestOptions {
  readonly accountKeys?: readonly string[];
  readonly requestNames?: readonly string[];
  /** What to use instead, added to the message. */
  readonly suggestion?: string;
}

type RuleOptions = [NoAccountFromRequestOptions];
type MessageIds = "claimed";

const names: JSONSchema4 = {
  type: "array",
  items: { type: "string", minLength: 1 },
  uniqueItems: true
};

const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: {
    accountKeys: names,
    requestNames: names,
    suggestion: { type: "string" }
  }
};

const DEFAULT_ACCOUNT_KEYS: readonly string[] = [
  "accountId",
  "account_id",
  "organizationId",
  "tenantId",
  "workspaceId"
];
const DEFAULT_SUGGESTION = "Read it from the session.";

/**
 * Whose data a request reads is decided by the session. An account id in the
 * query, the body or the path is only what the caller claims.
 */
export const noAccountFromRequestRule = createRule<RuleOptions, MessageIds>({
  name: RULE_NAME,
  meta: {
    type: "problem",
    docs: {
      description:
        "Signed-in routes take the account from the session, never from the request"
    },
    schema: [optionSchema],
    messages: {
      claimed:
        "`{{key}}` from the request is only what the caller claims. {{suggestion}}"
    }
  },
  defaultOptions: [{}],
  create(context, [options]) {
    const accountKeys = new Set(options.accountKeys ?? DEFAULT_ACCOUNT_KEYS);
    const requestNames = new Set(options.requestNames ?? DEFAULT_REQUEST_NAMES);
    const suggestion = options.suggestion ?? DEFAULT_SUGGESTION;

    function check(node: TSESTree.Node, key: string | undefined): void {
      if (key !== undefined && accountKeys.has(key)) {
        context.report({
          node,
          messageId: "claimed",
          data: { key, suggestion }
        });
      }
    }

    function checkPattern(pattern: TSESTree.ObjectPattern): void {
      for (const property of pattern.properties) {
        if (property.type === AST_NODE_TYPES.Property) {
          check(property, nameOf(property.key, property.computed));
        }
      }
    }

    return {
      MemberExpression(node) {
        if (isRequestPart(node.object, requestNames)) {
          check(node, nameOf(node.property, node.computed));
        }
      },
      VariableDeclarator(node) {
        if (
          node.id.type === AST_NODE_TYPES.ObjectPattern &&
          isRequestPart(node.init, requestNames)
        ) {
          checkPattern(node.id);
        }
      }
    };
  }
});
