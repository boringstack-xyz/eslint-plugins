import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { run } from "../src/run";

const RULES = `{ eqeqeq: ["error", "always"], "no-var": "error", curly: "off" }`;
const LOCKED = `{ linterOptions: { noInlineConfig: true }, rules: ${RULES} }`;

let cwd: string;

const write = (name: string, text: string): void =>
  writeFileSync(join(cwd, name), text);
const config = (...entries: string[]): string =>
  `export default [${entries.join(", ")}];`;

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), "eslint-locked-"));
  write("a.js", "");
  write("locked.mjs", config(LOCKED));
});

afterEach(() => rmSync(cwd, { recursive: true }));

describe("verify", () => {
  const verify = async (...own: string[]) => {
    write("eslint.config.mjs", config(...own));

    return run(["verify", "--locked", "locked.mjs", "*.js"], cwd);
  };

  it("accepts the same rules, and stricter ones", async () => {
    expect((await verify(LOCKED)).code).toBe(0);
    expect((await verify(LOCKED, `{ rules: { curly: "error" } }`)).code).toBe(
      0
    );
  });

  it.each([
    [`{ rules: { "no-var": "off" } }`, "no-var is not an error"],
    [`{ rules: { "no-var": "warn" } }`, "no-var is not an error"],
    [`{ rules: { eqeqeq: ["error", "smart"] } }`, "eqeqeq has other options"],
    [`{ files: ["a.js"], rules: { "no-var": "off" } }`, "no-var is not"],
    [`{ ignores: ["a.js"] }`, "is ignored"],
    [`{ linterOptions: { noInlineConfig: false } }`, "noInlineConfig"]
  ])("refuses %s after the locked rules", async (entry, problem) => {
    const { code, output } = await verify(LOCKED, entry);

    expect(code).toBe(1);
    expect(output).toContain(`a.js: `);
    expect(output).toContain(problem);
  });

  it("fails when nothing was compared", async () => {
    write("eslint.config.mjs", config(LOCKED));
    const args = ["verify", "--locked", "locked.mjs", "src/**/*.ts"];

    expect((await run(args, cwd)).code).toBe(1);
  });

  it("can't pass when a config doesn't load", async () => {
    expect((await verify("missing")).code).toBe(2);
  });
});

describe("baseline", () => {
  const compare = async (base: object, head: object, ...args: string[]) => {
    write("base.json", JSON.stringify(base));
    write("head.json", JSON.stringify(head));

    return (await run(["baseline", "base.json", "head.json", ...args], cwd))
      .code;
  };
  const entry = (count: number, rule = "no-var") => ({ [rule]: { count } });

  it("may shrink but not grow, in any file", async () => {
    const base = { "a.js": entry(2) };

    expect(await compare(base, { "a.js": entry(1) })).toBe(0);
    expect(await compare(base, { "a.js": entry(3) })).toBe(1);
    expect(await compare(base, { ...base, "b.js": entry(1) })).toBe(1);
  });

  it("refuses a rule that had nothing accepted, unless it is new", async () => {
    const head = { "a.js": entry(1, "eqeqeq") };

    expect(await compare({}, head)).toBe(1);
    expect(await compare({}, head, "--new-rule", "eqeqeq")).toBe(0);
  });

  it("can't pass on a file that isn't a baseline", async () => {
    expect(await compare([], {})).toBe(2);
    expect(await compare({ message: "Not Found" }, {})).toBe(2);
  });
});

it("explains itself when called wrongly", async () => {
  expect((await run([], cwd)).code).toBe(2);
  expect((await run(["verify"], cwd)).output).toContain("eslint-locked verify");
});
