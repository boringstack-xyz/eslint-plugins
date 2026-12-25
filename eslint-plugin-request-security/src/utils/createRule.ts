import { ESLintUtils } from "@typescript-eslint/utils";

export const createRule = ESLintUtils.RuleCreator(
  (ruleName) =>
    `https://github.com/boringstack-xyz/eslint-plugins/blob/main/eslint-plugin-request-security/docs/rules/${ruleName}.md`
);
