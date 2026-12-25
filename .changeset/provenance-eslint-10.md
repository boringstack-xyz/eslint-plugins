---
"@boring-stack-pkg/eslint-plugin-audit-log": patch
"@boring-stack-pkg/eslint-plugin-bullmq": patch
"@boring-stack-pkg/eslint-plugin-cache-keys": patch
"@boring-stack-pkg/eslint-plugin-code-flow": patch
"@boring-stack-pkg/eslint-plugin-comment-hygiene": patch
"@boring-stack-pkg/eslint-plugin-db-transactions": patch
"@boring-stack-pkg/eslint-plugin-drizzle-conventions": patch
"@boring-stack-pkg/eslint-plugin-elysia": patch
"@boring-stack-pkg/eslint-plugin-env-access": patch
"@boring-stack-pkg/eslint-plugin-i18n-keys": patch
"@boring-stack-pkg/eslint-plugin-jwt-cookies": patch
"@boring-stack-pkg/eslint-plugin-module-boundaries": patch
"@boring-stack-pkg/eslint-plugin-oauth-security": patch
"@boring-stack-pkg/eslint-plugin-react-component-architecture": patch
"@boring-stack-pkg/eslint-plugin-resource-architecture": patch
"@boring-stack-pkg/eslint-plugin-stripe-webhooks": patch
"@boring-stack-pkg/eslint-plugin-structured-logging": patch
"@boring-stack-pkg/eslint-plugin-tanstack-query-cache": patch
"@boring-stack-pkg/eslint-plugin-test-conventions": patch
"@boring-stack-pkg/eslint-plugin-three": patch
---

Publish with npm provenance, move `@typescript-eslint/utils` to 8.77.0 so the plugin loads under ESLint 10, and allow ESLint 10 in `peerDependencies`. Runtime dependencies with known advisories are bumped: `micromatch` to 4.0.8 and `yaml` to 2.9.1.
