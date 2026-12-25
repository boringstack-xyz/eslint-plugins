import {
  AST_NODE_TYPES,
  type TSESLint,
  type TSESTree
} from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import { descendants, findDefinition, nameOf } from "../utils/ast";
import { createRule } from "../utils/createRule";

export const RULE_NAME = "route-must-check-permission";

export interface RouteMustCheckPermissionOptions {
  /** Checks every role passes, so alone they don't protect a change. */
  readonly everyRoleChecks?: readonly string[];
  /** Routes everyone signed in may call, each with the reason. */
  readonly openRoutes?: Readonly<Record<string, string>>;
  /** Changes every role may make, each with the reason. */
  readonly openChanges?: Readonly<Record<string, string>>;
  /** Checks that the caller owns what they change. */
  readonly ownershipChecks?: readonly string[];
  readonly permissionChecks?: readonly string[];
  readonly serverNames?: readonly string[];
}

type RuleOptions = [RouteMustCheckPermissionOptions];
type MessageIds = "missing" | "openChange";

const DEFAULT_PERMISSION_CHECKS: readonly string[] = [
  "requireAbility",
  "requirePermission"
];
const DEFAULT_SERVER_NAMES: readonly string[] = ["app", "fastify"];
const METHODS = new Set([
  "all",
  "delete",
  "get",
  "patch",
  "post",
  "put",
  "route"
]);
/** A POST may be a search with a body; these always change something. */
const CHANGES = new Set(["DELETE", "PATCH", "PUT"]);
/** Hooks that run before the handler, and can still refuse the request. */
const GUARDS = ["onRequest", "preValidation", "preHandler"];

const names: JSONSchema4 = {
  type: "array",
  items: { type: "string", minLength: 1 },
  uniqueItems: true
};
const reasons: JSONSchema4 = {
  type: "object",
  additionalProperties: { type: "string", minLength: 1 }
};
const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: {
    everyRoleChecks: names,
    openRoutes: reasons,
    openChanges: reasons,
    ownershipChecks: names,
    permissionChecks: names,
    serverNames: names
  }
};

/**
 * Being signed in is not permission. Every route names the check it needs in
 * a hook that runs before its handler, or is listed as open with a reason.
 */
export const routeMustCheckPermissionRule = createRule<RuleOptions, MessageIds>(
  {
    name: RULE_NAME,
    meta: {
      type: "problem",
      docs: {
        description: "Every signed-in route names the permission it needs"
      },
      schema: [optionSchema],
      messages: {
        missing:
          "{{route}} has no permission check. Call one of [{{checks}}] in its preHandler, or list it in `openRoutes` with a reason.",
        openChange:
          "{{route}} changes data, and every role passes its check. Use a stricter one, add an ownership check, or list it in `openChanges` with a reason."
      }
    },
    defaultOptions: [{}],
    create(context, [options]) {
      const { sourceCode } = context;
      const everyRole = new Set(options.everyRoleChecks);
      const ownership = new Set(options.ownershipChecks);
      const permission = new Set(
        options.permissionChecks ?? DEFAULT_PERMISSION_CHECKS
      );
      const servers = new Set(options.serverNames ?? DEFAULT_SERVER_NAMES);
      const openRoutes = options.openRoutes ?? {};
      const openChanges = options.openChanges ?? {};
      const file = context.filename.replaceAll("\\", "/").split("/src/").pop();
      const hookChecks = new Set<string>();
      const routes: {
        checks: ReadonlySet<string>;
        method: string;
        node: TSESTree.Node;
        route: string;
      }[] = [];

      /** Names used in a hook, and in the helpers of this file it calls. */
      function namesUsed(
        root: TSESTree.Node,
        found = new Set<string>()
      ): Set<string> {
        for (const node of descendants(sourceCode, root)) {
          if (node.type !== AST_NODE_TYPES.Identifier || found.has(node.name)) {
            continue;
          }

          found.add(node.name);
          const definition = findDefinition(sourceCode, node);

          if (definition && isLocalHelper(definition)) {
            namesUsed(definition.node, found);
          }
        }

        return found;
      }

      function guardNames(
        routeOptions: TSESTree.ObjectExpression
      ): Set<string> {
        const found = new Set<string>();

        for (const property of routeOptions.properties) {
          if (
            property.type === AST_NODE_TYPES.Property &&
            GUARDS.includes(nameOf(property.key, property.computed) ?? "")
          ) {
            namesUsed(property.value, found);
          }
        }

        return found;
      }

      return {
        CallExpression(node) {
          const { callee } = node;

          if (
            callee.type !== AST_NODE_TYPES.MemberExpression ||
            callee.object.type !== AST_NODE_TYPES.Identifier ||
            !servers.has(callee.object.name)
          ) {
            return;
          }

          const called = nameOf(callee.property, callee.computed) ?? "";
          const [first, second] = node.arguments;

          if (!first) {
            return;
          }

          // A hook on the server itself covers all its routes
          if (called === "addHook") {
            if (
              second &&
              first.type === AST_NODE_TYPES.Literal &&
              GUARDS.includes(String(first.value))
            ) {
              namesUsed(second, hookChecks);
            }

            return;
          }

          if (!METHODS.has(called)) {
            return;
          }

          const isRoute = called === "route";
          const routeOptions = isRoute ? first : second;

          // `app.get("name")` reads a setting; a route has a handler as well
          if (!routeOptions) {
            return;
          }

          const isObject =
            routeOptions.type === AST_NODE_TYPES.ObjectExpression;
          const url = isRoute ? propertyText(routeOptions, "url") : text(first);
          const method = isRoute
            ? propertyText(routeOptions, "method")
            : called.toUpperCase();

          routes.push({
            checks: isObject ? guardNames(routeOptions) : new Set(),
            method,
            node,
            route: `${file} ${method} ${url}`
          });
        },
        "Program:exit"() {
          for (const { checks: own, method, node, route } of routes) {
            const checks = [...own, ...hookChecks];
            const strict = checks.some((name) => permission.has(name));
            const lenient = checks.some((name) => everyRole.has(name));

            if (!strict && !lenient) {
              if (!Object.hasOwn(openRoutes, route)) {
                context.report({
                  node,
                  messageId: "missing",
                  data: { checks: [...permission].join(", "), route }
                });
              }
            } else if (
              !strict &&
              [...CHANGES].some((change) => method.includes(change)) &&
              !checks.some((name) => ownership.has(name)) &&
              !Object.hasOwn(openChanges, route)
            ) {
              context.report({
                node,
                messageId: "openChange",
                data: { route }
              });
            }
          }
        }
      };

      function text(node: TSESTree.Node): string {
        return node.type === AST_NODE_TYPES.Literal
          ? String(node.value)
          : sourceCode.getText(node);
      }

      function propertyText(node: TSESTree.Node, key: string): string {
        const property =
          node.type === AST_NODE_TYPES.ObjectExpression
            ? node.properties.find(
                (item): item is TSESTree.Property =>
                  item.type === AST_NODE_TYPES.Property &&
                  nameOf(item.key, item.computed) === key
              )
            : undefined;

        return property ? text(property.value) : "";
      }
    }
  }
);

/** A function or const of this file; an import or a parameter is only a name. */
function isLocalHelper(definition: TSESLint.Scope.Definition): boolean {
  return (
    definition.node.type === AST_NODE_TYPES.FunctionDeclaration ||
    (definition.node.type === AST_NODE_TYPES.VariableDeclarator &&
      definition.node.init !== null &&
      definition.node.init.type === AST_NODE_TYPES.ArrowFunctionExpression)
  );
}
