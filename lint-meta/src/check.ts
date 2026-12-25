import type { Baseline } from "@boring-stack-pkg/eslint-config-locked";

import { type IMetaConfig, isOff } from "./config";
import { rules } from "./rules";
import type { IMetaRule, IRepo, IViolation } from "./types";

export interface IFinding extends IViolation {
  readonly rule: string;
}

const EVERY_RULE: readonly (readonly [string, IMetaRule])[] =
  Object.entries(rules);

export function checkRepo(repo: IRepo, config: IMetaConfig): IFinding[] {
  const configured: Readonly<Record<string, object | undefined>> =
    config.rules ?? {};

  return EVERY_RULE.flatMap(([name, rule]) => {
    const options = configured[name] ?? {};

    return isOff(options)
      ? []
      : rule.run(repo, options).map((found) => ({ ...found, rule: name }));
  });
}

/** How many of each rule a file has, in ESLint's own format. */
export function countFindings(findings: readonly IFinding[]): Baseline {
  const counts: Record<string, Record<string, { count: number }>> = {};

  for (const { file, rule } of findings) {
    const entry = ((counts[file] ??= {})[rule] ??= { count: 0 });
    entry.count += 1;
  }

  return Object.fromEntries(
    Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))
  );
}
