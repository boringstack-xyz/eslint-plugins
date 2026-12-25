# eslint-plugin-fastify

[![npm](https://img.shields.io/npm/v/@boring-stack-pkg/eslint-plugin-fastify?logo=npm)](https://www.npmjs.com/package/@boring-stack-pkg/eslint-plugin-fastify) [![source](https://img.shields.io/badge/source-github-blue?logo=github)](https://github.com/boringstack-xyz/eslint-plugins/tree/main/eslint-plugin-fastify)

ESLint rules for Fastify apps. The counterpart of `elysia/route-must-check-ability`.

## Install

```sh
pnpm add -D @boring-stack-pkg/eslint-plugin-fastify
```

Peer deps: `eslint` 8.57, 9 or 10, `@typescript-eslint/parser >= 8`, `typescript >= 5`.

## Use (flat config)

```js
import tsParser from "@typescript-eslint/parser";
import fastifyPlugin from "@boring-stack-pkg/eslint-plugin-fastify";

export default [
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser: tsParser },
    plugins: { fastify: fastifyPlugin },
    rules: fastifyPlugin.configs.recommended.rules
  }
];
```

## Rules

| Rule                                                                       | Description                                         |
| -------------------------------------------------------------------------- | --------------------------------------------------- |
| [`route-must-check-permission`](docs/rules/route-must-check-permission.md) | Every signed-in route names the permission it needs |

## License

MIT.
