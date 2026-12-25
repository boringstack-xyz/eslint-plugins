import { parse } from "yaml";

import type { IRepo } from "./types";

type Dictionary = Readonly<Record<string, unknown>>;

export function isDictionary(value: unknown): value is Dictionary {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A nested dictionary, or an empty one: `at(workflow, "jobs", "test")`. */
export function at(value: unknown, ...path: readonly string[]): Dictionary {
  let current = value;

  for (const key of path) {
    current = isDictionary(current) ? current[key] : undefined;
  }

  return isDictionary(current) ? current : {};
}

export function strings(value: Dictionary): [string, string][] {
  return Object.entries(value).flatMap(([key, item]) =>
    typeof item === "string" ? [[key, item] satisfies [string, string]] : []
  );
}

/** JSON with comments and trailing commas, as in tsconfig.json. */
export function parseJson(text: string): unknown {
  const plain = text.replace(
    /("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (_, quoted: string | undefined) => quoted ?? ""
  );

  return JSON.parse(
    plain.replace(
      /("(?:[^"\\]|\\.)*")|,(?=\s*[}\]])/g,
      (_, quoted: string | undefined) => quoted ?? ""
    )
  );
}

export function readJson(repo: IRepo, path: string): Dictionary {
  const text = repo.read(path);

  return text === undefined ? {} : at(parseJson(text));
}

export interface IStep {
  readonly job: string;
  readonly step: Dictionary;
}

export interface IWorkflow {
  readonly content: Dictionary;
  readonly file: string;
  readonly jobs: readonly (readonly [string, Dictionary])[];
  readonly steps: readonly IStep[];
}

function stepsOf(job: string, container: Dictionary): IStep[] {
  const { steps } = container;

  return Array.isArray(steps)
    ? steps.map((step) => ({ job, step: at(step) }))
    : [];
}

/** Every workflow, and every action that the repo defines itself. */
export function workflows(repo: IRepo): IWorkflow[] {
  return repo
    .files([
      ".github/workflows/*.{yml,yaml}",
      ".github/actions/**/action.{yml,yaml}"
    ])
    .map((file) => {
      const content = at(parse(repo.read(file) ?? ""));
      const jobs = Object.entries(at(content, "jobs")).map(
        ([name, job]) => [name, at(job)] as const
      );

      return {
        content,
        file,
        jobs,
        steps: [
          ...jobs.flatMap(([name, job]) => stepsOf(name, job)),
          ...stepsOf("action", at(content, "runs"))
        ]
      };
    });
}
