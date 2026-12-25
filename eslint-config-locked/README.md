# eslint-config-locked

Keeps a repo's lint rules from being weakened by the change they should check.

An ESLint plugin can't do this: the repo's own config decides which rules are on. This package locks the config, and gives CI two commands that notice a weaker one.

## Install

```sh
pnpm add -D @boring-stack-pkg/eslint-config-locked
```

Needs ESLint 9 or 10 and Node 22 or later.

## Lock a config

```js
import { lockConfig } from "@boring-stack-pkg/eslint-config-locked";

export default lockConfig([
  { files: ["src/**/*.ts"], plugins, rules: { eqeqeq: "error" } }
]);
```

`lockConfig` refuses warnings, and makes `eslint-disable` comments do nothing.

## Check it in CI

```sh
eslint-locked verify --locked ../policy/eslint.config.mjs "src/**/*.ts"
eslint-locked baseline base.json eslint-suppressions.json
```

- **`verify`** compares, file by file, the rules the repo ends up with to the locked ones. It fails when a rule is off, a warning or has other options, when a file is ignored, or when comments can switch rules off. Extra or stricter rules are fine.
- **`baseline`** fails when an [ESLint suppressions file](https://eslint.org/docs/latest/use/suppressions) accepts more than the base branch's. A rule that had nothing accepted counts too. Name a rule that the change adds with `--new-rule`.

Exit codes: 0 passed, 1 failed, 2 could not run.

## What makes it strict

These commands only help when the change can't edit them:

1. Keep the locked config and the workflow that runs these commands in **another repo**. Make it a required workflow with an organisation ruleset, if your plan has those.
2. Install this package and the locked config from there, not from the pull request.
3. In that workflow, also **lint with the locked config itself**: `eslint --no-config-lookup -c ../policy/eslint.config.mjs src`. Then the repo's config decides nothing. `verify` compares rule names and options, so it can't tell when a config swaps a plugin for another one with the same name. This step can.
4. Require a review from a few named people, through `CODEOWNERS`, for the ESLint config, the suppressions file and `.github/`.

`verify` loads the repo's ESLint config, which is code from the pull request. Run it without secrets and with a read-only token.

## License

MIT.
