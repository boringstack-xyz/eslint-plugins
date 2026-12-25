import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";

import { nameOf, unwrap } from "./ast";

export const DEFAULT_REQUEST_NAMES: readonly string[] = ["req", "request"];
const REQUEST_PARTS = new Set(["body", "params", "query"]);

/** `req.body`, `request.params`, `request.query`: what the caller sent. */
export function isRequestPart(
  expression: TSESTree.Node | null,
  requestNames: ReadonlySet<string>
): boolean {
  if (!expression) {
    return false;
  }

  const node = unwrap(expression);

  if (node.type !== AST_NODE_TYPES.MemberExpression) {
    return false;
  }

  const object = unwrap(node.object);

  return (
    REQUEST_PARTS.has(nameOf(node.property, node.computed) ?? "") &&
    object.type === AST_NODE_TYPES.Identifier &&
    requestNames.has(object.name)
  );
}
