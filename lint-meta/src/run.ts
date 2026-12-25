import {
  type Baseline,
  compareBaselines,
  parseBaseline
} from "@boring-stack-pkg/eslint-config-locked";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { checkRepo, countFindings } from "./check";
import { checkConfig } from "./config";
import { openRepo } from "./repo";
import { rules } from "./rules";

export const BASELINE = "meta-suppressions.json";
export const USAGE = `lint-meta [--config meta.config.mjs] [--suppress-all | --prune]
lint-meta --list

  --suppress-all  Accept what is wrong today, in ${BASELINE}.
  --prune         Take what is fixed out of ${BASELINE}.
  --list          Show every rule.`;

export interface IRunResult {
  readonly code: 0 | 1 | 2;
  readonly output: string;
}

/** Exit code 1 means the check failed, 2 that it could not run. */
export async function run(
  argv: readonly string[],
  cwd: string
): Promise<IRunResult> {
  try {
    const { values } = parseArgs({
      args: [...argv],
      options: {
        config: { type: "string" },
        list: { type: "boolean" },
        prune: { type: "boolean" },
        "suppress-all": { type: "boolean" }
      }
    });

    if (values.list === true) {
      return { code: 0, output: listRules() };
    }

    const imported: { default?: unknown } = await import(
      pathToFileURL(resolve(cwd, values.config ?? "meta.config.mjs")).href
    );
    const findings = checkRepo(openRepo(cwd), checkConfig(imported.default));
    const found = countFindings(findings);
    const path = join(cwd, BASELINE);
    const accepted: Baseline = existsSync(path)
      ? parseBaseline(readFileSync(path, "utf8"))
      : {};
    const grown = compareBaselines(accepted, found);

    if (
      values["suppress-all"] === true ||
      (values.prune === true && grown.length === 0)
    ) {
      writeFileSync(path, `${JSON.stringify(found, null, 2)}\n`);

      return { code: 0, output: `Wrote ${BASELINE}.` };
    }

    if (grown.length > 0) {
      const isGrown = new Set(
        grown.map((line) => line.replace(/ \d+ -> \d+$/, ""))
      );

      return {
        code: 1,
        output: findings
          .filter(({ file, rule }) => isGrown.has(`${file}: ${rule}`))
          .map(({ file, message, rule }) => `${file}\n  ${message}  ${rule}`)
          .join("\n")
      };
    }

    const fixed = compareBaselines(found, accepted);

    return fixed.length > 0
      ? {
          code: 1,
          output: `${BASELINE} accepts what is already fixed. Run with --prune.`
        }
      : { code: 0, output: "OK" };
  } catch (error) {
    return {
      code: 2,
      output: `Could not run: ${error instanceof Error ? error.message : "unknown error"}\n\n${USAGE}`
    };
  }
}

export function listRules(): string {
  return Object.entries(rules)
    .map(([name, { description }]) => `| \`${name}\` | ${description} |`)
    .join("\n");
}
