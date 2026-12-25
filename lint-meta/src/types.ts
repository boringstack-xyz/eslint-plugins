export interface IViolation {
  readonly file: string;
  readonly message: string;
}

/** What a rule sees of the repo. Paths are relative to its root. */
export interface IRepo {
  readonly exists: (path: string) => boolean;
  readonly files: (
    patterns: readonly string[],
    ignore?: readonly string[]
  ) => string[];
  /** The file's text, or undefined when it isn't there. */
  readonly read: (path: string) => string | undefined;
}

interface IRuleDefinition<TOptions extends object> {
  readonly defaults: TOptions;
  readonly description: string;
  readonly run: (repo: IRepo, options: TOptions) => IViolation[];
}

export interface IMetaRule<TOptions extends object = object> {
  readonly defaults: TOptions;
  readonly description: string;
  /** A method, so that rules with different options fit in one list. */
  run(repo: IRepo, options: Partial<TOptions>): IViolation[];
}

/** Options that a repo leaves out keep the rule's defaults. */
export function defineRule<TOptions extends object>(
  rule: IRuleDefinition<TOptions>
): IMetaRule<TOptions> {
  return {
    ...rule,
    run: (repo, options) => rule.run(repo, { ...rule.defaults, ...options })
  };
}
