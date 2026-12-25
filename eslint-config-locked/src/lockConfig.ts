import type { Linter } from "eslint";

/**
 * Makes a flat config strict: every rule is `error` or `off`, and comments in
 * a source file can't switch one off. A warning is refused, because nobody
 * has to act on it.
 */
export function lockConfig(
  configs: readonly Linter.Config[]
): readonly Linter.Config[] {
  return Object.freeze(configs.map(lockEntry));
}

function lockEntry(config: Linter.Config): Linter.Config {
  for (const [rule, entry] of Object.entries(config.rules ?? {})) {
    const severity: unknown = Array.isArray(entry) ? entry[0] : entry;

    if (severity === "warn" || severity === 1) {
      throw new Error(`${rule} is a warning. Make it "error" or "off".`);
    }
  }

  // An entry with only `ignores` applies to every file, and must stay that way
  const isGlobalIgnore = Object.keys(config).every(
    (key) => key === "ignores" || key === "name"
  );

  return Object.freeze(
    isGlobalIgnore
      ? { ...config }
      : {
          ...config,
          linterOptions: {
            ...config.linterOptions,
            noInlineConfig: true,
            reportUnusedDisableDirectives: "off" as const
          }
        }
  );
}
