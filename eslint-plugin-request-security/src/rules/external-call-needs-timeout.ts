import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import { constInit, nameOf, unwrap } from "../utils/ast";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "external-call-needs-timeout";

export interface ExternalCallNeedsTimeoutOptions {
  /** Names of axios itself, not of clients created with a timeout. */
  readonly axiosNames?: readonly string[];
}

type RuleOptions = [ExternalCallNeedsTimeoutOptions];
type MessageIds = "unbounded";

const names: JSONSchema4 = {
  type: "array",
  items: { type: "string", minLength: 1 },
  uniqueItems: true
};

const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: { axiosNames: names }
};

const DEFAULT_AXIOS_NAMES: readonly string[] = ["axios"];
const GLOBAL_OBJECTS = new Set(["globalThis", "self", "window"]);
const LIMITS = new Set(["signal", "timeout"]);
/** Where each axios method takes its config; the one before is the payload. */
const CONFIG_POSITION = new Map([
  ["create", 0],
  ["request", 0],
  ["delete", 1],
  ["get", 1],
  ["head", 1],
  ["options", 1],
  ["patch", 2],
  ["post", 2],
  ["put", 2]
]);

/**
 * Neither fetch nor axios gives up by itself. A service that stops answering
 * then holds the request, and whoever waits for it, until a restart.
 */
export const externalCallNeedsTimeoutRule = createRule<RuleOptions, MessageIds>(
  {
    name: RULE_NAME,
    meta: {
      type: "problem",
      docs: { description: "Every direct HTTP call ends after a set time" },
      schema: [optionSchema],
      messages: {
        unbounded:
          "This call waits forever if the service stops answering. Pass `timeout` (axios) or `signal: AbortSignal.timeout(ms)` (fetch)."
      }
    },
    defaultOptions: [{}],
    create(context, [options]) {
      const { sourceCode } = context;
      const axiosNames = new Set(options.axiosNames ?? DEFAULT_AXIOS_NAMES);

      /** The call's options, or undefined when it isn't fetch or axios. */
      function configPosition(
        node: TSESTree.CallExpression
      ): number | undefined {
        const callee = unwrap(node.callee);

        if (callee.type === AST_NODE_TYPES.Identifier) {
          if (axiosNames.has(callee.name)) {
            const [first] = node.arguments;

            return first?.type === AST_NODE_TYPES.ObjectExpression ? 0 : 1;
          }

          return callee.name === "fetch" ? 1 : undefined;
        }

        if (
          callee.type !== AST_NODE_TYPES.MemberExpression ||
          callee.object.type !== AST_NODE_TYPES.Identifier
        ) {
          return undefined;
        }

        const method = nameOf(callee.property, callee.computed) ?? "";

        if (GLOBAL_OBJECTS.has(callee.object.name) && method === "fetch") {
          return 1;
        }

        return axiosNames.has(callee.object.name)
          ? CONFIG_POSITION.get(method)
          : undefined;
      }

      function hasLimit(
        expression: TSESTree.Node | undefined,
        seen: ReadonlySet<string> = new Set()
      ): boolean {
        if (!expression) {
          return false;
        }

        const node = unwrap(expression);

        if (node.type === AST_NODE_TYPES.Identifier) {
          return (
            !seen.has(node.name) &&
            hasLimit(constInit(sourceCode, node), new Set([...seen, node.name]))
          );
        }

        return (
          node.type === AST_NODE_TYPES.ObjectExpression &&
          node.properties.some((property) =>
            property.type === AST_NODE_TYPES.SpreadElement
              ? hasLimit(property.argument, seen)
              : LIMITS.has(nameOf(property.key, property.computed) ?? "")
          )
        );
      }

      return {
        CallExpression(node) {
          const position = configPosition(node);

          if (position !== undefined && !hasLimit(node.arguments[position])) {
            context.report({ node, messageId: "unbounded" });
          }
        }
      };
    }
  }
);
