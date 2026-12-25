import { ESLint, type Linter } from "eslint";
import { isDeepStrictEqual } from "node:util";
import { glob } from "tinyglobby";

export interface VerifyOptions {
  readonly cwd: string;
  /** Which files to compare, as globs from `cwd`. */
  readonly files: readonly string[];
  /** The locked config: a path outside the repo being checked. */
  readonly lockedConfig: string;
  /** The repo's own config. By default ESLint looks it up. */
  readonly ownConfig?: string;
}

/**
 * Compares, for every file, the rules a repo's own config ends up with to the
 * locked ones, and says where the repo's are weaker.
 */
export async function verifyConfig({
  cwd,
  files,
  lockedConfig,
  ownConfig
}: VerifyOptions): Promise<string[]> {
  const locked = new ESLint({ cwd, overrideConfigFile: lockedConfig });
  const own = new ESLint({
    cwd,
    ...(ownConfig === undefined ? {} : { overrideConfigFile: ownConfig })
  });
  const paths = await glob([...files], {
    cwd,
    dot: true,
    ignore: ["**/node_modules/**"]
  });

  if (paths.length === 0) {
    return [`No file matches ${files.join(", ")}`];
  }

  const problems: string[] = [];

  for (const path of paths.sort()) {
    const expected = await configFor(locked, path);

    if (expected) {
      const actual = await configFor(own, path);
      problems.push(
        ...weakerThan(expected, actual).map((problem) => `${path}: ${problem}`)
      );
    }
  }

  return problems;
}

async function configFor(
  eslint: ESLint,
  path: string
): Promise<Linter.Config | undefined> {
  if (await eslint.isPathIgnored(path)) {
    return undefined;
  }

  const config: Linter.Config | undefined =
    await eslint.calculateConfigForFile(path);

  return config;
}

function weakerThan(
  expected: Linter.Config,
  actual: Linter.Config | undefined
): string[] {
  if (!actual) {
    return ["is ignored"];
  }

  const problems =
    actual.linterOptions?.noInlineConfig === true
      ? []
      : ["comments can switch rules off (noInlineConfig)"];

  for (const [rule, entry] of Object.entries(expected.rules ?? {})) {
    if (severityOf(entry) !== 2) {
      continue;
    }

    const own = actual.rules?.[rule];

    if (severityOf(own) !== 2) {
      problems.push(`${rule} is not an error`);
    } else if (!isDeepStrictEqual(optionsOf(own), optionsOf(entry))) {
      problems.push(`${rule} has other options`);
    }
  }

  return problems;
}

/** ESLint resolves every entry to `[severity, ...options]`. */
function severityOf(entry: Linter.RuleEntry | undefined): unknown {
  return Array.isArray(entry) ? entry[0] : entry;
}

function optionsOf(entry: Linter.RuleEntry | undefined): unknown[] {
  return Array.isArray(entry) ? entry.slice(1) : [];
}
