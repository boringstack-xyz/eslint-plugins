import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import {
  calleeName,
  constInit,
  findDefinition,
  nameOf,
  returnedExpressions,
  unwrap
} from "../utils/ast";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "no-unsafe-url";

export interface NoUnsafeUrlOptions {
  /** Constants that hold the address of a service. */
  readonly baseUrls?: readonly string[];
  /** Calls whose result can't add a path segment, a parameter or a query. */
  readonly encoders?: readonly string[];
  /** Functions whose string argument is a URL. */
  readonly requestFunctions?: readonly string[];
  /** Functions that return a finished URL or query string. */
  readonly urlBuilders?: readonly string[];
}

type RuleOptions = [NoUnsafeUrlOptions];
type MessageIds = "raw";

const names: JSONSchema4 = {
  type: "array",
  items: { type: "string", minLength: 1 },
  uniqueItems: true
};

const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: {
    baseUrls: names,
    encoders: names,
    requestFunctions: names,
    urlBuilders: names
  }
};

const DEFAULT_ENCODERS: readonly string[] = ["encodeURIComponent"];
const DEFAULT_REQUEST_FUNCTIONS: readonly string[] = [
  "delete",
  "fetch",
  "get",
  "patch",
  "post",
  "put",
  "request"
];
const URL_START = /^(?:https?:\/\/|\/[a-z]|v\d+\/)/i;
const URL_NAME = /^(?:url|uri|endpoint)$|(?:Url|URL|Uri|Endpoint)$/;
const SCHEME_ONLY = /^https?:\/\/$/i;
const CONSTANT_NAME = /^[A-Z][A-Z\d_]*$/;

/**
 * A value from the request, written into the URL of another service, can hold
 * `../`, `/` or `?` and so change which resource the request reaches.
 */
export const noUnsafeUrlRule = createRule<RuleOptions, MessageIds>({
  name: RULE_NAME,
  meta: {
    type: "problem",
    docs: { description: "Every dynamic part of a URL is encoded" },
    schema: [optionSchema],
    messages: {
      raw: "`{{part}}` is written into a URL as it is, so a value holding `../`, `/` or `?` changes which resource the request reaches. Encode it ({{encoders}}), or build the query with URLSearchParams."
    }
  },
  defaultOptions: [{}],
  create(context, [options]) {
    const { sourceCode } = context;
    const baseUrls = new Set(options.baseUrls);
    const encoders = options.encoders ?? DEFAULT_ENCODERS;
    const safeCalls = new Set([...encoders, ...(options.urlBuilders ?? [])]);
    const requestFunctions = new Set(
      options.requestFunctions ?? DEFAULT_REQUEST_FUNCTIONS
    );

    /** A parameter typed URLSearchParams: the compiler holds callers to it. */
    function isTypedQuery(identifier: TSESTree.Identifier): boolean {
      const name = findDefinition(sourceCode, identifier)?.name;
      const type =
        name?.type === AST_NODE_TYPES.Identifier
          ? name.typeAnnotation?.typeAnnotation
          : undefined;

      return (
        type?.type === AST_NODE_TYPES.TSTypeReference &&
        type.typeName.type === AST_NODE_TYPES.Identifier &&
        type.typeName.name === "URLSearchParams"
      );
    }

    function isSafeCall(
      node: TSESTree.CallExpression,
      seen: ReadonlySet<string>
    ): boolean {
      const name = calleeName(node) ?? "";

      if (safeCalls.has(name)) {
        return true;
      }

      if (
        name === "toString" &&
        node.callee.type === AST_NODE_TYPES.MemberExpression
      ) {
        return isSafe(node.callee.object, seen);
      }

      // A helper in this file, whose every returned value is itself safe
      const returned = returnedExpressions(sourceCode, node);
      const key = `${name}()`;

      return (
        returned !== undefined &&
        returned.length > 0 &&
        !seen.has(key) &&
        returned.every((value) => isSafe(value, new Set([...seen, key])))
      );
    }

    // `seen` holds the names being resolved, so a cycle ends.
    function isSafe(
      expression: TSESTree.Node,
      seen: ReadonlySet<string> = new Set()
    ): boolean {
      const node = unwrap(expression);

      switch (node.type) {
        case AST_NODE_TYPES.Literal:
          return true;
        case AST_NODE_TYPES.TemplateLiteral:
          return node.expressions.every((part) => isSafe(part, seen));
        case AST_NODE_TYPES.BinaryExpression:
          return (
            node.operator === "+" &&
            concatParts(node).every((part) => isSafe(part, seen))
          );
        case AST_NODE_TYPES.ConditionalExpression:
          return [node.consequent, node.alternate].every((part) =>
            isSafe(part, seen)
          );
        case AST_NODE_TYPES.MemberExpression:
          return isFixedMember(node);
        case AST_NODE_TYPES.NewExpression:
          return (
            node.callee.type === AST_NODE_TYPES.Identifier &&
            node.callee.name === "URLSearchParams"
          );
        case AST_NODE_TYPES.CallExpression:
          return isSafeCall(node, seen);
        case AST_NODE_TYPES.Identifier: {
          if (baseUrls.has(node.name)) {
            return true;
          }

          if (seen.has(node.name)) {
            return false;
          }

          const init = constInit(sourceCode, node);

          return init
            ? isSafe(init, new Set([...seen, node.name]))
            : isTypedQuery(node);
        }
        default:
          return false;
      }
    }

    function isUrlPosition(node: TSESTree.Node): boolean {
      const { parent } = node;

      switch (parent?.type) {
        case AST_NODE_TYPES.Property:
          return (
            parent.value === node &&
            URL_NAME.test(nameOf(parent.key, parent.computed) ?? "")
          );
        case AST_NODE_TYPES.VariableDeclarator:
          return (
            parent.id.type === AST_NODE_TYPES.Identifier &&
            URL_NAME.test(parent.id.name)
          );
        case AST_NODE_TYPES.AssignmentExpression:
          return (
            parent.right === node &&
            parent.left.type === AST_NODE_TYPES.Identifier &&
            URL_NAME.test(parent.left.name)
          );
        case AST_NODE_TYPES.CallExpression:
          return (
            parent.callee !== node &&
            requestFunctions.has(calleeName(parent) ?? "")
          );
        default:
          return false;
      }
    }

    function check(
      node: TSESTree.Node,
      firstText: string,
      parts: readonly TSESTree.Node[]
    ): void {
      // `https://${address}` only gives an address its scheme
      const looksLikeUrl =
        URL_START.test(firstText) &&
        !(SCHEME_ONLY.test(firstText) && parts.length === 1);

      if (!looksLikeUrl && !isUrlPosition(node)) {
        return;
      }

      for (const part of parts) {
        if (!isSafe(part)) {
          context.report({
            node: part,
            messageId: "raw",
            data: {
              encoders: encoders.join(", "),
              part: sourceCode.getText(part)
            }
          });
        }
      }
    }

    return {
      TemplateLiteral(node) {
        const texts = node.quasis.map((quasi) => quasi.value.raw);

        if (
          node.expressions.length > 0 &&
          node.parent.type !== AST_NODE_TYPES.TaggedTemplateExpression &&
          isUrlText(texts)
        ) {
          check(node, texts[0] ?? "", node.expressions);
        }
      },
      BinaryExpression(node) {
        if (
          node.operator !== "+" ||
          node.parent.type === AST_NODE_TYPES.BinaryExpression
        ) {
          return;
        }

        const parts = concatParts(node);
        const texts = parts.flatMap((part) => stringValue(part) ?? []);
        const [first] = parts;

        if (first && isUrlText(texts)) {
          check(
            node,
            stringValue(first) ?? "",
            parts.filter((part) => stringValue(part) === undefined)
          );
        }
      }
    };
  }
});

/** Prose, SQL and markup hold spaces or line breaks; a URL doesn't. */
function isUrlText(texts: readonly string[]): boolean {
  return (
    texts.some((text) => text.includes("/")) &&
    !texts.some((text) => /\s/.test(text))
  );
}

function stringValue(node: TSESTree.Node): string | undefined {
  return node.type === AST_NODE_TYPES.Literal && typeof node.value === "string"
    ? node.value
    : undefined;
}

/** The parts of `"a" + b + "c"`, left to right. */
function concatParts(node: TSESTree.Node): TSESTree.Node[] {
  return node.type === AST_NODE_TYPES.BinaryExpression && node.operator === "+"
    ? [...concatParts(node.left), ...concatParts(node.right)]
    : [node];
}

/** `config.API`, an enum member, `process.env.API` or `this.baseURL`. */
function isFixedMember(node: TSESTree.MemberExpression): boolean {
  if (node.computed || node.property.type !== AST_NODE_TYPES.Identifier) {
    return false;
  }

  const { object, property } = node;

  if (object.type === AST_NODE_TYPES.Identifier) {
    return (
      (object.name === "config" ||
        object.name === "env" ||
        /^[A-Z]/.test(object.name)) &&
      CONSTANT_NAME.test(property.name)
    );
  }

  if (object.type === AST_NODE_TYPES.ThisExpression) {
    return property.name === "baseURL";
  }

  return (
    object.type === AST_NODE_TYPES.MemberExpression &&
    object.object.type === AST_NODE_TYPES.Identifier &&
    object.object.name === "process" &&
    nameOf(object.property, object.computed) === "env"
  );
}
