# @boring-stack-pkg/eslint-plugin-db-transactions

## 0.2.0

### Minor Changes

- [#32](https://github.com/boringstack-xyz/eslint-plugins/pull/32) [`0f2a1fc`](https://github.com/boringstack-xyz/eslint-plugins/commit/0f2a1fc5e3a085863cca7dd17da99fe085a9bbed) Thanks [@agjs](https://github.com/agjs)! - Knex support. New rule `no-outer-handle-in-transaction`: whatever opened a transaction must not be used inside it, for reads as well as writes. The other two rules now also know `this.db`, `db("table").insert()` and `.del()`.

## 0.1.3

### Patch Changes

- [#23](https://github.com/boringstack-xyz/eslint-plugins/pull/23) [`fec580a`](https://github.com/boringstack-xyz/eslint-plugins/commit/fec580a9732d118be8799463899c108fe705ae5b) Thanks [@agjs](https://github.com/agjs)! - Publish with npm provenance, move `@typescript-eslint/utils` to 8.77.0 so the plugin loads under ESLint 10, and allow ESLint 10 in `peerDependencies`. Runtime dependencies with known advisories are bumped: `micromatch` to 4.0.8 and `yaml` to 2.9.1.

## 0.1.2

### Patch Changes

- [`b45c58b`](https://github.com/boringstack-xyz/eslint-plugins/commit/b45c58b50b9b26dc5dd203719ce2328fcc664b54) Thanks [@agjs](https://github.com/agjs)! - Republish READMEs after monorepo migration — npm still showed stale per-repo CI badges on 0.1.1.

## 0.1.1

### Patch Changes

- [`4ea8d31`](https://github.com/boringstack-xyz/eslint-plugins/commit/4ea8d31533a64de2be713b0efeef67b3bc062917) Thanks [@agjs](https://github.com/agjs)! - Initial publish under the `@boring-stack-pkg` scope. The plugins were previously distributed via GitHub tarball references; this is the first npm release, with built artifacts pre-shipped in `dist/`, no install-time build, and OIDC provenance.
