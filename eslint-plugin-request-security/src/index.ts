import type { TSESLint } from "@typescript-eslint/utils";

import { name, version } from "../package.json";
import { recommendedRules } from "./configs/recommended";
import { rules } from "./rules";

type RequestSecurityPlugin = TSESLint.FlatConfig.Plugin & {
  configs: Record<string, TSESLint.FlatConfig.Config>;
};

const plugin: RequestSecurityPlugin = {
  meta: { name, version },
  rules,
  configs: {}
};

plugin.configs.recommended = {
  plugins: { "request-security": plugin },
  rules: recommendedRules
};

export { rules };
export const configs = plugin.configs;
export default plugin;
