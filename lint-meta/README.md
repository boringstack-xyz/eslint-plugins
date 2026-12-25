# lint-meta

ESLint reads one source file at a time. `lint-meta` checks the repo around it: workflows, versions, settings, and files that belong together.

## Install

```sh
pnpm add -D @boring-stack-pkg/lint-meta
```

## Use

```js
// meta.config.mjs
import { defineConfig } from "@boring-stack-pkg/lint-meta";

export default defineConfig({
  rules: {
    "commands-in-ci": { commands: ["pnpm lint", "pnpm lint-meta"] },
    "images-pinned": {
      off: "The platform team rebuilds our images every night"
    }
  }
});
```

```sh
lint-meta                 # exit code 0 passed, 1 failed, 2 could not run
lint-meta --suppress-all  # accept what is wrong today
lint-meta --prune         # after fixing something
```

Every rule is on. A rule can only be off with a reason. What was wrong before is counted in `meta-suppressions.json`, which may only shrink: compare it with the base branch's using `eslint-locked baseline`.

## Keep a pull request from loosening it

Also run the base branch's config on the new code. A rule that the pull request switches off, or gives easier options, then still counts:

```sh
mkdir -p .lint-base
git show origin/main:meta.config.mjs > .lint-base/meta.config.mjs
git show origin/main:meta-suppressions.json > .lint-base/meta-suppressions.json

lint-meta
lint-meta --config .lint-base/meta.config.mjs
eslint-locked baseline .lint-base/meta-suppressions.json meta-suppressions.json
```

## Rules

| Rule                           | What it checks                                                                               |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| `actions-pinned`               | Actions from elsewhere are pinned to a commit, not to a tag.                                 |
| `agent-index`                  | The file agents read first is a short index.                                                 |
| `cancel-stated`                | A workflow that groups its runs says if a new one cancels the old.                           |
| `commands-in-ci`               | The commands that guard the repo run in its workflows.                                       |
| `compiler-settings`            | The compiler keeps the settings named here.                                                  |
| `documented-settings`          | Every setting that the code reads is documented.                                             |
| `exact-versions`               | Dependencies have one exact version.                                                         |
| `generated-files`              | Generated files say so at the top, with the command that makes them.                         |
| `helpers-have-one-home`        | A shared helper is written once, in the file named here.                                     |
| `images-pinned`                | Container images are pinned by digest.                                                       |
| `job-timeouts`                 | Every job ends after a set time, not after GitHub's 6 hours.                                 |
| `links-exist`                  | Links between the repo's documents lead somewhere.                                           |
| `lint-plugins-used`            | Every installed ESLint plugin is part of the lint config.                                    |
| `logic-has-test`               | A file with logic has a test next to it.                                                     |
| `no-hidden-files`              | Two files don't differ only in .ts and .tsx: TypeScript would skip one.                      |
| `no-outside-values-in-scripts` | Values from outside reach a workflow's script as variables.                                  |
| `no-suppression-comments`      | No comment switches off a compiler, linter or formatter.                                     |
| `one-library-per-job`          | Two libraries for the same job aren't installed together.                                    |
| `one-runtime-version`          | Node and pnpm have the same major version in package.json, .nvmrc, Docker and the workflows. |
| `runner-pinned`                | Jobs name the version of the system they run on.                                             |
| `skipped-tests-tracked`        | A skipped test links to the issue that brings it back.                                       |
| `workflow-permissions`         | Every workflow says which permissions its token has.                                         |

## License

MIT.
