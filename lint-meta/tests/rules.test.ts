import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { type RuleName, checkRepo, defineConfig, rules } from "../src";
import { openRepo } from "../src/repo";

interface ICase {
  readonly rule: RuleName;
  readonly options?: object;
  readonly good: Readonly<Record<string, string>>;
  readonly bad: Readonly<Record<string, string>>;
}

const COMMIT = "a".repeat(40);
const DIGEST = `sha256:${"b".repeat(64)}`;
const workflow = (job: string, top = "permissions: {}") => ({
  ".github/workflows/ci.yml": `${top}\njobs:\n  test:\n${job}`
});
const step = (text: string) => workflow(`    steps:\n      - ${text}`);

const CASES: readonly ICase[] = [
  {
    rule: "workflow-permissions",
    good: workflow("    steps: []"),
    bad: workflow("    steps: []", "on: push")
  },
  {
    rule: "actions-pinned",
    good: step(`uses: actions/checkout@${COMMIT} # v4`),
    bad: step("uses: actions/checkout@v4")
  },
  {
    rule: "job-timeouts",
    good: workflow("    timeout-minutes: 5"),
    bad: workflow("    runs-on: ubuntu-24.04")
  },
  {
    rule: "runner-pinned",
    good: workflow("    runs-on: ubuntu-24.04"),
    bad: workflow("    runs-on: [self-hosted, ubuntu-latest]")
  },
  {
    rule: "cancel-stated",
    good: workflow(
      "    steps: []",
      "concurrency: { group: a, cancel-in-progress: false }"
    ),
    bad: workflow("    steps: []", "concurrency: a")
  },
  {
    rule: "no-outside-values-in-scripts",
    good: step("run: echo ${{ github.sha }}"),
    bad: step("run: |\n          echo '${{ github.event.pull_request.title }}'")
  },
  {
    rule: "images-pinned",
    good: {
      Dockerfile: `FROM node:26@${DIGEST} AS build\nFROM build\nFROM scratch`
    },
    bad: { Dockerfile: "FROM --platform=linux/amd64 node:26 AS build" }
  },
  {
    rule: "images-pinned",
    good: workflow(
      `    services:\n      db:\n        image: postgres:18@${DIGEST}`
    ),
    bad: workflow("    services:\n      db:\n        image: postgres:18")
  },
  {
    rule: "one-runtime-version",
    good: {
      "package.json": `{"engines":{"node":"26.*"}}`,
      ".nvmrc": "v26.1.0"
    },
    bad: { "package.json": `{"engines":{"node":"26.*"}}`, ".nvmrc": "24" }
  },
  {
    rule: "one-runtime-version",
    good: {
      "package.json": `{"packageManager":"pnpm@11.1.0"}`,
      ...step(`{ uses: pnpm/action-setup@${COMMIT}, with: { version: 11 } }`)
    },
    bad: {
      "package.json": `{"packageManager":"pnpm@11.1.0"}`,
      ...step(`{ uses: pnpm/action-setup@${COMMIT}, with: { version: 10 } }`)
    }
  },
  {
    rule: "commands-in-ci",
    options: { commands: ["pnpm lint"] },
    good: step("run: pnpm lint"),
    bad: step("run: echo pnpm lint")
  },
  {
    rule: "exact-versions",
    good: {
      "package.json": `{"dependencies":{"a":"1.2.3","b":"file:c.tgz","c":"npm:@x/y@6.0.2"}}`
    },
    bad: { "package.json": `{"devDependencies":{"a":"^1.2.3"}}` }
  },
  {
    rule: "one-library-per-job",
    options: { groups: [["moment", "luxon"]] },
    good: { "package.json": `{"dependencies":{"luxon":"1.0.0"}}` },
    bad: {
      "package.json": `{"dependencies":{"luxon":"1.0.0","moment":"1.0.0"}}`
    }
  },
  {
    rule: "no-suppression-comments",
    good: { "src/a.ts": `const rule = "eslint-disable";` },
    bad: { "src/a.ts": "run(); // @ts-ignore" }
  },
  {
    rule: "no-hidden-files",
    good: { "src/a.test.ts": "", "src/a.view.test.tsx": "" },
    bad: { "src/a.test.ts": "", "src/a.test.tsx": "" }
  },
  {
    rule: "helpers-have-one-home",
    options: { helpers: { now: "src/time.ts" } },
    good: { "src/time.ts": "export const now = 1;", "src/a.ts": "use(now);" },
    bad: {
      "src/time.ts": "export const now = 1;",
      "src/a.ts": "function now() {}"
    }
  },
  {
    rule: "generated-files",
    options: { files: { "src/schema.ts": "pnpm generate" } },
    good: { "src/schema.ts": "// Written by `pnpm generate`" },
    bad: { "src/schema.ts": "export {};" }
  },
  {
    rule: "logic-has-test",
    good: { "src/a.utils.ts": "", "src/a.utils.edge.test.ts": "" },
    bad: { "src/a.utils.ts": "", "src/b.utils.test.ts": "" }
  },
  {
    rule: "skipped-tests-tracked",
    good: { "src/a.test.ts": "// ABC-12\nit.skip('x', run);" },
    bad: { "src/a.test.ts": "it.skip('x', run);" }
  },
  {
    rule: "documented-settings",
    options: { settings: [{ file: "src/env.ts", pattern: "^  ([A-Z_]+):" }] },
    good: { "src/env.ts": "  API_URL: string", ".env.example": "API_URL=" },
    bad: { "src/env.ts": "  API_URL: string", ".env.example": "API_URL_OLD=" }
  },
  {
    rule: "compiler-settings",
    good: {
      "tsconfig.json": `{ // why\n "compilerOptions": { "strict": true, }, }`
    },
    bad: { "tsconfig.json": `{ "compilerOptions": { "strict": false } }` }
  },
  {
    rule: "lint-plugins-used",
    good: {
      "package.json": `{"devDependencies":{"eslint-plugin-a":"1.0.0"}}`,
      "eslint.config.js": `import a from "eslint-plugin-a";`
    },
    bad: {
      "package.json": `{"devDependencies":{"@x/eslint-plugin":"1.0.0"}}`,
      "eslint.config.js": ""
    }
  },
  {
    rule: "agent-index",
    options: { lines: 2 },
    good: { "AGENTS.md": "one\ntwo\n" },
    bad: { "AGENTS.md": "one\ntwo\nthree" }
  },
  {
    rule: "links-exist",
    good: {
      "docs/a.md": "[b](../README.md#x) [c](https://x.y) [d](#e)",
      "README.md": ""
    },
    bad: { "docs/a.md": "[b](README.md)", "README.md": "" }
  }
];

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lint-meta-"));
});

afterEach(() => rmSync(root, { recursive: true }));

function rulesHit(
  { options = {}, rule }: ICase,
  files: ICase["good"]
): string[] {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }

  return checkRepo(openRepo(root), defineConfig({ rules: { [rule]: options } }))
    .filter((found) => found.rule === rule)
    .map((found) => found.rule);
}

describe.each(CASES)("$rule", (example) => {
  it("finds what is wrong", () => {
    expect(rulesHit(example, example.bad)).toHaveLength(1);
  });

  it("accepts what is right", () => {
    expect(rulesHit(example, example.good)).toEqual([]);
  });
});

it("has a case for every rule", () => {
  expect([...new Set(CASES.map(({ rule }) => rule))].sort()).toEqual(
    Object.keys(rules).sort()
  );
});
