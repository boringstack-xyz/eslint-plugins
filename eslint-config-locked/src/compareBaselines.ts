/** ESLint's suppressions file: per file and rule, how many are accepted. */
export type Baseline = Readonly<
  Record<string, Readonly<Record<string, { readonly count: number }>>>
>;

/**
 * Where `head` accepts more than `base`. A rule missing from `base` had
 * nothing accepted, so its entries count as growth too, unless it is named in
 * `newRules`: rules that this change adds.
 */
export function compareBaselines(
  base: Baseline,
  head: Baseline,
  newRules: readonly string[] = []
): string[] {
  return Object.entries(head).flatMap(([file, rules]) =>
    Object.entries(rules).flatMap(([rule, { count }]) => {
      const before = base[file]?.[rule]?.count ?? 0;

      return count > before && !newRules.includes(rule)
        ? [`${file}: ${rule} ${before} -> ${count}`]
        : [];
    })
  );
}

export function parseBaseline(text: string): Baseline {
  const value: unknown = JSON.parse(text);

  if (!isBaseline(value)) {
    throw new Error("This is not an ESLint suppressions file.");
  }

  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBaseline(value: unknown): value is Baseline {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (rules) =>
        isRecord(rules) &&
        Object.values(rules).every(
          (entry) => isRecord(entry) && typeof entry["count"] === "number"
        )
    )
  );
}
