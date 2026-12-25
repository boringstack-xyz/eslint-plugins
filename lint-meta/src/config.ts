import { type RuleName, rules } from "./rules";

type Options<TRule extends RuleName> = Partial<
  (typeof rules)[TRule]["defaults"]
>;

/** A rule is on. It takes options, or a reason why it is off. */
export interface IMetaConfig {
  readonly rules?: {
    readonly [TRule in RuleName]?: Options<TRule> | { readonly off: string };
  };
}

export function defineConfig(config: IMetaConfig): IMetaConfig {
  return config;
}

export function isOff(options: object): options is { readonly off: string } {
  return "off" in options;
}

/** Refuses a config that names an unknown rule, or no reason. */
export function checkConfig(value: unknown): IMetaConfig {
  const { rules: configured = {} } = isConfig(value) ? value : {};

  for (const [name, options] of Object.entries(configured)) {
    if (!Object.hasOwn(rules, name)) {
      throw new Error(`There is no rule "${name}".`);
    }

    if (isOff(options) && options.off.trim().length < 10) {
      throw new Error(`Say in a sentence why "${name}" is off.`);
    }
  }

  return { rules: configured };
}

function isConfig(value: unknown): value is IMetaConfig {
  if (typeof value === "object" && value !== null) {
    return true;
  }

  throw new Error("The config must export an object as its default.");
}
