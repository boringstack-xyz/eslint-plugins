import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/utils";
import type { JSONSchema4 } from "@typescript-eslint/utils/json-schema";

import { createRule } from "../utils/createRule";
import { DEFAULT_TRANSACTION_METHOD } from "../utils/db";

export const RULE_NAME = "no-outer-handle-in-transaction";

export interface NoOuterHandleInTransactionOptions {
  readonly transactionMethod?: string;
}

type RuleOptions = [NoOuterHandleInTransactionOptions];
type MessageIds = "outerHandle";

const optionSchema: JSONSchema4 = {
  type: "object",
  additionalProperties: false,
  properties: { transactionMethod: { type: "string", minLength: 1 } }
};

type Callback =
  | TSESTree.ArrowFunctionExpression
  | TSESTree.FunctionExpression;

interface ITransaction {
  readonly callback: Callback;
  /** What opened the transaction: `db`, `this.client`. */
  readonly handle: string;
  readonly txParam: string;
}

/** `db` or `this.store.db` as text, undefined for anything that computes. */
function pathOf(node: TSESTree.Node): string | undefined {
  if (node.type === AST_NODE_TYPES.Identifier) {
    return node.name;
  }
  if (node.type === AST_NODE_TYPES.ThisExpression) {
    return "this";
  }
  if (
    node.type === AST_NODE_TYPES.MemberExpression &&
    !node.computed &&
    node.property.type === AST_NODE_TYPES.Identifier
  ) {
    const object = pathOf(node.object);

    return object === undefined ? undefined : `${object}.${node.property.name}`;
  }

  return undefined;
}

/** The start of a chain: `trx` for `trx("users").where(...)`. */
function rootOf(node: TSESTree.Node): TSESTree.Node {
  if (node.type === AST_NODE_TYPES.MemberExpression) {
    return rootOf(node.object);
  }

  return node.type === AST_NODE_TYPES.CallExpression
    ? rootOf(node.callee)
    : node;
}

export const noOuterHandleInTransactionRule = createRule<
  RuleOptions,
  MessageIds
>({
  name: RULE_NAME,
  meta: {
    type: "problem",
    docs: {
      description:
        "Inside a transaction, don't query through the handle that opened it: that query runs on another connection."
    },
    schema: [optionSchema],
    messages: {
      outerHandle:
        "`{{handle}}` opened this transaction. Here it uses another connection: the query doesn't see the transaction's changes, isn't rolled back, and can wait forever for a free connection. Use `{{txParam}}`."
    }
  },
  defaultOptions: [{ transactionMethod: DEFAULT_TRANSACTION_METHOD }],
  create(context, [options]) {
    const transactionMethod =
      options.transactionMethod ?? DEFAULT_TRANSACTION_METHOD;
    const open: ITransaction[] = [];

    function transactionOf(node: Callback): ITransaction | undefined {
      const { parent } = node;
      const [param] = node.params;

      if (
        parent.type !== AST_NODE_TYPES.CallExpression ||
        parent.arguments[0] !== node ||
        parent.callee.type !== AST_NODE_TYPES.MemberExpression ||
        parent.callee.computed ||
        parent.callee.property.type !== AST_NODE_TYPES.Identifier ||
        parent.callee.property.name !== transactionMethod ||
        param?.type !== AST_NODE_TYPES.Identifier
      ) {
        return undefined;
      }

      const handle = pathOf(parent.callee.object);

      // `db.transaction(db => ...)`: inside, the name means the transaction
      return handle === undefined || handle.split(".")[0] === param.name
        ? undefined
        : { callback: node, handle, txParam: param.name };
    }

    /** A subquery or raw value handed to the transaction's own query. */
    function isPartOfTxQuery(node: TSESTree.Node, tx: ITransaction): boolean {
      let current: TSESTree.Node | undefined = node.parent;
      let child: TSESTree.Node = node;

      while (current !== undefined && current !== tx.callback) {
        if (
          current.type === AST_NODE_TYPES.AwaitExpression ||
          current.type === AST_NODE_TYPES.ReturnStatement
        ) {
          return false;
        }
        if (
          current.type === AST_NODE_TYPES.CallExpression &&
          current.callee !== child
        ) {
          const root = rootOf(current.callee);

          if (
            root.type === AST_NODE_TYPES.Identifier &&
            root.name === tx.txParam
          ) {
            return true;
          }
        }
        child = current;
        current = current.parent;
      }

      return false;
    }

    function enter(node: Callback): void {
      const tx = transactionOf(node);

      if (tx !== undefined) {
        open.push(tx);
      }
    }

    function exit(node: Callback): void {
      if (open.at(-1)?.callback === node) {
        open.pop();
      }
    }

    return {
      ArrowFunctionExpression: enter,
      "ArrowFunctionExpression:exit": exit,
      FunctionExpression: enter,
      "FunctionExpression:exit": exit,

      CallExpression(node) {
        // `db("users")` calls the handle, `db.insert(users)` a method of it
        const used = [
          node.callee,
          ...(node.callee.type === AST_NODE_TYPES.MemberExpression
            ? [node.callee.object]
            : [])
        ].map(pathOf);
        const tx = open.find(({ handle }) => used.includes(handle));

        if (tx !== undefined && !isPartOfTxQuery(node, tx)) {
          context.report({
            node: node.callee,
            messageId: "outerHandle",
            data: { handle: tx.handle, txParam: tx.txParam }
          });
        }
      }
    };
  }
});
