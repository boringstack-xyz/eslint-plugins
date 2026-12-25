import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import { compareBaselines, parseBaseline } from "./compareBaselines";
import { verifyConfig } from "./verifyConfig";

export const USAGE = `eslint-locked verify --locked <config> [--own <config>] <glob>...
  Fails when the repo's own ESLint config is weaker than the locked one.

eslint-locked baseline <base file> <head file> [--new-rule <rule>]...
  Fails when the suppressions file accepts more than the base branch's.`;

export interface RunResult {
  readonly code: 0 | 1 | 2;
  readonly output: string;
}

/** Exit code 1 means the check failed, 2 that it could not run. */
export async function run(
  argv: readonly string[],
  cwd: string
): Promise<RunResult> {
  try {
    const { positionals, values } = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: {
        locked: { type: "string" },
        "new-rule": { type: "string", multiple: true },
        own: { type: "string" }
      }
    });
    const [command, ...rest] = positionals;

    if (
      command === "verify" &&
      values.locked !== undefined &&
      rest.length > 0
    ) {
      const problems = await verifyConfig({
        cwd,
        files: rest,
        lockedConfig: resolve(cwd, values.locked),
        ...(values.own === undefined
          ? {}
          : { ownConfig: resolve(cwd, values.own) })
      });

      return report(
        problems,
        "The ESLint config is weaker than the locked one"
      );
    }

    const [base, head] = rest;

    if (command === "baseline" && base !== undefined && head !== undefined) {
      const [before, after] = [base, head].map((path) =>
        parseBaseline(readFileSync(resolve(cwd, path), "utf8"))
      );

      return report(
        compareBaselines(before ?? {}, after ?? {}, values["new-rule"]),
        "The baseline may only shrink. Fix these instead"
      );
    }

    return { code: 2, output: USAGE };
  } catch (error) {
    return {
      code: 2,
      output: `Could not run: ${error instanceof Error ? error.message : "unknown error"}`
    };
  }
}

function report(problems: readonly string[], title: string): RunResult {
  return problems.length === 0
    ? { code: 0, output: "OK" }
    : { code: 1, output: `${title}:\n${problems.join("\n")}` };
}
