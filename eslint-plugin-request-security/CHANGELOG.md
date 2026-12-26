# @boring-stack-pkg/eslint-plugin-request-security

## 0.2.0

### Minor Changes

- [#36](https://github.com/boringstack-xyz/eslint-plugins/pull/36) [`7f94e63`](https://github.com/boringstack-xyz/eslint-plugins/commit/7f94e63ff9606bb03f8f64250fc716b74e880f8a) Thanks [@agjs](https://github.com/agjs)! - `no-account-from-request` takes `checks`: functions that compare the claimed account with the session. A claimed account may go straight into one of them, and nowhere else.

## 0.1.0

### Minor Changes

- [#27](https://github.com/boringstack-xyz/eslint-plugins/pull/27) [`75336eb`](https://github.com/boringstack-xyz/eslint-plugins/commit/75336ebd64a3d95f09c38b6e420f8c9df69e9695) Thanks [@agjs](https://github.com/agjs)! - First release: rules that keep request values out of URLs, SQL, spreadsheets and access decisions, a permission check for Fastify routes, and a locked ESLint config.
