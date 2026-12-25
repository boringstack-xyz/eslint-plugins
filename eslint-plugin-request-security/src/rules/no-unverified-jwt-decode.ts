import { AST_NODE_TYPES } from "@typescript-eslint/utils";

import { calleeName, unwrap } from "../utils/ast";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "no-unverified-jwt-decode";

/** Functions that read a token without checking its signature, per package. */
const DECODERS = new Map([
  ["jose", "decodeJwt"],
  ["jsonwebtoken", "decode"]
]);
/** What the package is called when it comes from somewhere we can't see. */
const USUAL_NAMES = new Set(["jsonwebtoken", "jwt"]);

export const noUnverifiedJwtDecodeRule = createRule({
  name: RULE_NAME,
  meta: {
    type: "problem",
    docs: { description: "Tokens are verified, never only decoded" },
    schema: [],
    messages: {
      unverified:
        "{{name}}() reads a token without checking who signed it. Use the package's verify function."
    }
  },
  defaultOptions: [],
  create(context) {
    /** Local names of decode functions, and of the packages that hold one. */
    const functions = new Set<string>();
    const packages = new Map<string, string>();

    return {
      ImportDeclaration(node) {
        const decoder = DECODERS.get(node.source.value);

        if (decoder === undefined) {
          return;
        }

        for (const specifier of node.specifiers) {
          if (specifier.type !== AST_NODE_TYPES.ImportSpecifier) {
            packages.set(specifier.local.name, decoder);
          } else if (
            specifier.imported.type === AST_NODE_TYPES.Identifier &&
            specifier.imported.name === decoder
          ) {
            functions.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        const callee = unwrap(node.callee);
        const name = calleeName(node) ?? "";
        const isDecode =
          callee.type === AST_NODE_TYPES.Identifier
            ? functions.has(name)
            : callee.type === AST_NODE_TYPES.MemberExpression &&
              callee.object.type === AST_NODE_TYPES.Identifier &&
              (packages.get(callee.object.name) === name ||
                (USUAL_NAMES.has(callee.object.name) && name === "decode"));

        if (isDecode) {
          context.report({ node, messageId: "unverified", data: { name } });
        }
      }
    };
  }
});
