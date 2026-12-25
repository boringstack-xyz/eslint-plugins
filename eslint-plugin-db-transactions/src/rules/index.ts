import { multiWriteMustBeTransactionalRule } from "./multi-write-must-be-transactional";
import { noOuterHandleInTransactionRule } from "./no-outer-handle-in-transaction";
import { transactionUsesTxNotDbRule } from "./transaction-uses-tx-not-db";

export const rules = {
  "multi-write-must-be-transactional": multiWriteMustBeTransactionalRule,
  "no-outer-handle-in-transaction": noOuterHandleInTransactionRule,
  "transaction-uses-tx-not-db": transactionUsesTxNotDbRule
};
