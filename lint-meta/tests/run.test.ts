import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

import { BASELINE, listRules, run } from "../src/run";

let cwd: string;

const write = (name: string, text: string): void =>
  writeFileSync(join(cwd, name), text);
const packages = (...versions: string[]): void =>
  write(
    "package.json",
    JSON.stringify({
      dependencies: Object.fromEntries(versions.map((v, i) => [`p${i}`, v]))
    })
  );
const OFF = `"agent-index": { off: "Not part of this test" }, "compiler-settings": { off: "Not part of this test" }`;
const config = (rules = ""): void =>
  write(`meta.config.mjs`, `export default { rules: { ${OFF}, ${rules} } };`);

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), "lint-meta-run-"));
  config();
});

afterEach(() => rmSync(cwd, { recursive: true }));

it("names the file, the problem and the rule", async () => {
  packages("^1.0.0");
  const { code, output } = await run([], cwd);

  expect(code).toBe(1);
  expect(output).toContain("package.json\n");
  expect(output).toContain("exact-versions");
});

it("accepts what was there, refuses more, and asks to shrink", async () => {
  packages("^1.0.0", "^2.0.0");
  expect((await run(["--suppress-all"], cwd)).code).toBe(0);
  expect((await run([], cwd)).code).toBe(0);

  packages("^1.0.0", "^2.0.0", "^3.0.0");
  expect((await run([], cwd)).code).toBe(1);
  expect((await run(["--prune"], cwd)).code).toBe(1);

  packages("^1.0.0", "2.0.0");
  expect((await run([], cwd)).code).toBe(1);
  expect((await run(["--prune"], cwd)).code).toBe(0);
  expect(readFileSync(join(cwd, BASELINE), "utf8")).toContain('"count": 1');
});

it("needs a reason to switch a rule off, and knows its rules", async () => {
  packages("1.0.0");
  write(
    "meta.config.mjs",
    `export default { rules: { "links-exist": { off: "no" } } };`
  );
  expect((await run([], cwd)).code).toBe(2);
});

it("refuses a rule that doesn't exist", async () => {
  write("meta.config.mjs", `export default { rules: { "no-such-rule": {} } };`);
  expect((await run([], cwd)).output).toContain("no-such-rule");
});

it("can't pass without a config", async () => {
  expect((await run(["--config", "missing.mjs"], cwd)).code).toBe(2);
});

it("documents every rule in the README", () => {
  const readme = readFileSync(
    join(import.meta.dirname, "../README.md"),
    "utf8"
  );

  expect(readme.replace(/ +/g, " ")).toContain(listRules());
});

it("still holds a base branch's rules after a change switches one off", async () => {
  packages("^1.0.0");
  writeFileSync(
    join(cwd, "base.config.mjs"),
    `export default { rules: { ${OFF} } };`
  );
  config(`"exact-versions": { off: "This rule is in my way" }`);

  expect((await run([], cwd)).code).toBe(0);
  expect((await run(["--config", "base.config.mjs"], cwd)).code).toBe(1);
});
