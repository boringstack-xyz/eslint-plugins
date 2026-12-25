# eslint-plugin-request-security

[![npm](https://img.shields.io/npm/v/@boring-stack-pkg/eslint-plugin-request-security?logo=npm)](https://www.npmjs.com/package/@boring-stack-pkg/eslint-plugin-request-security) [![source](https://img.shields.io/badge/source-github-blue?logo=github)](https://github.com/boringstack-xyz/eslint-plugins/tree/main/eslint-plugin-request-security)

ESLint rules that keep what a request sent out of URLs, SQL, spreadsheets and access decisions.

## Install

```sh
pnpm add -D @boring-stack-pkg/eslint-plugin-request-security
```

Peer deps: `eslint` 8.57, 9 or 10, `@typescript-eslint/parser >= 8`, `typescript >= 5`.

## Use (flat config)

```js
import tsParser from "@typescript-eslint/parser";
import requestSecurity from "@boring-stack-pkg/eslint-plugin-request-security";

export default [
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser: tsParser },
    plugins: { "request-security": requestSecurity },
    rules: requestSecurity.configs.recommended.rules
  }
];
```

## Rules

| Rule                                                                           | Description                                                |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| [`external-call-needs-timeout`](docs/rules/external-call-needs-timeout.md)     | Every direct `fetch` or axios call ends after a set time   |
| [`no-account-from-request`](docs/rules/no-account-from-request.md)             | The account comes from the session, never from the request |
| [`no-rate-limit-key-from-header`](docs/rules/no-rate-limit-key-from-header.md) | A rate limit isn't counted by something the caller sends   |
| [`no-unsafe-csv`](docs/rules/no-unsafe-csv.md)                                 | CSV files are written with formulas escaped                |
| [`no-unsafe-sql`](docs/rules/no-unsafe-sql.md)                                 | SQL text holds only constants and approved helpers         |
| [`no-unsafe-url`](docs/rules/no-unsafe-url.md)                                 | Every dynamic part of a URL is encoded                     |
| [`no-unverified-jwt-decode`](docs/rules/no-unverified-jwt-decode.md)           | Tokens are verified, never only decoded                    |
| [`request-spread-first`](docs/rules/request-spread-first.md)                   | What the server sets comes after what the request sent     |

## License

MIT.
