import {
  AST_NODE_TYPES,
  ASTUtils,
  type TSESLint,
  type TSESTree
} from "@typescript-eslint/utils";

type SourceCode = Readonly<TSESLint.SourceCode>;

/** Strips what changes only the type: `x as T`, `x!`, `x satisfies T`. */
export function unwrap(node: TSESTree.Node): TSESTree.Node {
  let current = node;

  while (
    current.type === AST_NODE_TYPES.TSAsExpression ||
    current.type === AST_NODE_TYPES.TSNonNullExpression ||
    current.type === AST_NODE_TYPES.TSSatisfiesExpression ||
    current.type === AST_NODE_TYPES.TSTypeAssertion ||
    current.type === AST_NODE_TYPES.ChainExpression
  ) {
    current = current.expression;
  }

  return current;
}

/** The name of a property or key: `a.name`, `a["name"]`, `{ name }`. */
export function nameOf(
  key: TSESTree.Node,
  computed: boolean
): string | undefined {
  if (key.type === AST_NODE_TYPES.Literal) {
    return String(key.value);
  }

  return key.type === AST_NODE_TYPES.Identifier && !computed
    ? key.name
    : undefined;
}

/** The name a call goes by: `f()` and `a.b.f()` are both `f`. */
export function calleeName(node: TSESTree.CallExpression): string | undefined {
  const callee = unwrap(node.callee);

  if (callee.type === AST_NODE_TYPES.Identifier) {
    return callee.name;
  }

  return callee.type === AST_NODE_TYPES.MemberExpression
    ? nameOf(callee.property, callee.computed)
    : undefined;
}

export function findDefinition(
  sourceCode: SourceCode,
  identifier: TSESTree.Identifier
): TSESLint.Scope.Definition | undefined {
  return ASTUtils.findVariable(sourceCode.getScope(identifier), identifier.name)
    ?.defs[0];
}

/**
 * What a `const` was initialised with. A `let`, a parameter, an import or a
 * destructured value gives undefined: its value isn't known from here.
 */
export function constInit(
  sourceCode: SourceCode,
  identifier: TSESTree.Identifier
): TSESTree.Expression | undefined {
  const node = findDefinition(sourceCode, identifier)?.node;

  return node?.type === AST_NODE_TYPES.VariableDeclarator &&
    node.parent.kind === "const" &&
    node.id.type === AST_NODE_TYPES.Identifier
    ? (node.init ?? undefined)
    : undefined;
}

/** Every node under `root`, itself included, except what `skip` refuses. */
export function* descendants(
  sourceCode: SourceCode,
  root: TSESTree.Node,
  skip: (node: TSESTree.Node) => boolean = () => false
): Generator<TSESTree.Node> {
  yield root;

  for (const key of sourceCode.visitorKeys[root.type] ?? []) {
    const value: unknown = Reflect.get(root, key);

    for (const child of Array.isArray(value) ? value : [value]) {
      if (isNode(child) && !skip(child)) {
        yield* descendants(sourceCode, child, skip);
      }
    }
  }
}

function isNode(value: unknown): value is TSESTree.Node {
  return typeof value === "object" && value !== null && "type" in value;
}

type FunctionNode =
  | TSESTree.ArrowFunctionExpression
  | TSESTree.FunctionDeclaration
  | TSESTree.FunctionExpression;

function isFunction(
  node: TSESTree.Node | null | undefined
): node is FunctionNode {
  return (
    node?.type === AST_NODE_TYPES.ArrowFunctionExpression ||
    node?.type === AST_NODE_TYPES.FunctionExpression ||
    node?.type === AST_NODE_TYPES.FunctionDeclaration
  );
}

function functionReturns(
  sourceCode: SourceCode,
  fn: FunctionNode
): TSESTree.Expression[] {
  if (fn.body.type !== AST_NODE_TYPES.BlockStatement) {
    return [fn.body];
  }

  const returned: TSESTree.Expression[] = [];

  for (const node of descendants(sourceCode, fn.body, isFunction)) {
    if (node.type === AST_NODE_TYPES.ReturnStatement && node.argument) {
      returned.push(node.argument);
    }
  }

  return returned;
}

/**
 * What a helper in the same file can return: `helper()`, or `this.helper()`
 * of the class around the call. Undefined when the helper isn't in this file.
 */
export function returnedExpressions(
  sourceCode: SourceCode,
  call: TSESTree.CallExpression
): TSESTree.Expression[] | undefined {
  const callee = unwrap(call.callee);

  if (callee.type === AST_NODE_TYPES.Identifier) {
    const definition = findDefinition(sourceCode, callee)?.node;
    const fn = isFunction(definition)
      ? definition
      : constInit(sourceCode, callee);

    return isFunction(fn) ? functionReturns(sourceCode, fn) : undefined;
  }

  if (
    callee.type !== AST_NODE_TYPES.MemberExpression ||
    callee.object.type !== AST_NODE_TYPES.ThisExpression
  ) {
    return undefined;
  }

  const name = nameOf(callee.property, callee.computed);
  const classBody = sourceCode
    .getAncestors(call)
    .reverse()
    .find((node) => node.type === AST_NODE_TYPES.ClassBody);

  if (classBody?.type !== AST_NODE_TYPES.ClassBody || name === undefined) {
    return undefined;
  }

  for (const member of classBody.body) {
    if (
      (member.type === AST_NODE_TYPES.MethodDefinition ||
        member.type === AST_NODE_TYPES.PropertyDefinition) &&
      nameOf(member.key, member.computed) === name &&
      isFunction(member.value)
    ) {
      return functionReturns(sourceCode, member.value);
    }
  }

  return undefined;
}
