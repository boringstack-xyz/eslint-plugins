import { dirname, join, normalize } from "node:path/posix";

import { at, readJson } from "../parsers";
import { defineRule } from "../types";

const SOURCE = ["{src,scripts}/**/*.{js,jsx,mjs,ts,tsx}"] as const;
const SUPPRESSION =
  /(?:@ts-(?:ignore|expect-error|nocheck)|eslint-(?:disable|enable)|prettier-ignore|(?:istanbul|c8|v8) ignore)\b/;

export const noSuppressionComments = defineRule({
  description: "No comment switches off a compiler, linter or formatter.",
  defaults: {
    files: SOURCE as readonly string[],
    ignore: [] as readonly string[]
  },
  run: (repo, { files, ignore }) =>
    repo.files(files, ignore).flatMap((file) =>
      (repo.read(file) ?? "").split("\n").flatMap((line, index) => {
        const comment = /(?:\/\/|\/\*|^\s*\*|\{\/\*)(.*)$/.exec(line)?.[1];
        const found = SUPPRESSION.exec(comment ?? "")?.[0];

        return found === undefined
          ? []
          : [
              {
                file,
                message: `Line ${index + 1}: fix the cause instead of using ${found}.`
              }
            ];
      })
    )
});

export const helpersHaveOneHome = defineRule({
  description: "A shared helper is written once, in the file named here.",
  defaults: {
    files: SOURCE as readonly string[],
    helpers: {} as Readonly<Record<string, string>>
  },
  run: (repo, { files, helpers }) =>
    repo.files(files).flatMap((file) => {
      const text = repo.read(file) ?? "";

      return Object.entries(helpers).flatMap(([name, home]) =>
        file !== home &&
        new RegExp(
          `^\\s*(?:export\\s+)?(?:const|(?:async\\s+)?function)\\s+${name}\\b`,
          "m"
        ).test(text)
          ? [{ file, message: `${name} already exists in ${home}. Import it.` }]
          : []
      );
    })
});

export const generatedFiles = defineRule({
  description:
    "Generated files say so at the top, with the command that makes them.",
  defaults: { files: {} as Readonly<Record<string, string>> },
  run: (repo, { files }) =>
    Object.entries(files).flatMap(([file, command]) => {
      const top = repo.read(file)?.slice(0, 500);

      if (top === undefined) {
        return [{ file, message: `It isn't there. Run \`${command}\`.` }];
      }

      return top.includes(command)
        ? []
        : [{ file, message: `Its first lines don't name \`${command}\`.` }];
    })
});

export const logicHasTest = defineRule({
  description: "A file with logic has a test next to it.",
  defaults: {
    files: ["src/**/*.{service,utils}.ts"] as readonly string[],
    ignore: [] as readonly string[]
  },
  run: (repo, { files, ignore }) =>
    repo
      .files(files, [...ignore, "**/*.test.*"])
      .filter((file) => {
        const base = file.replace(/\.[jt]sx?$/, "");

        return (
          repo.files([`${escapeGlob(base)}{,.*}.test.{js,jsx,ts,tsx}`])
            .length === 0
        );
      })
      .map((file) => ({
        file,
        message: "Add a test next to it, named after it."
      }))
});

function escapeGlob(path: string): string {
  return path.replace(/[()[\]{}!*?]/g, "\\$&");
}

export const skippedTestsTracked = defineRule({
  description: "A skipped test links to the issue that brings it back.",
  defaults: {
    files: ["**/*.{spec,test}.{js,jsx,ts,tsx}"] as readonly string[],
    /** How far above the test the link may be. */
    lines: 10
  },
  run: (repo, { files, lines }) =>
    repo.files(files).flatMap((file) => {
      const text = (repo.read(file) ?? "").split("\n");

      return text.flatMap((line, index) =>
        /\b(?:(?:describe|it|test)\.(?:fixme|only|skip|todo)|x(?:describe|it|test))\s*\(/.test(
          line
        ) &&
        !/https?:\/\/|\b[A-Z]{2,}-\d+\b/.test(
          text.slice(Math.max(0, index - lines), index + 1).join("\n")
        )
          ? [
              {
                file,
                message: `Line ${index + 1}: name the issue that brings this test back.`
              }
            ]
          : []
      );
    })
});

export const documentedSettings = defineRule({
  description: "Every setting that the code reads is documented.",
  defaults: {
    /** A file, and the pattern whose first group is a setting's name. */
    settings: [] as readonly {
      readonly file: string;
      readonly pattern: string;
    }[],
    documentation: [".env.example"] as readonly string[]
  },
  run: (repo, { documentation, settings }) => {
    const documented = documentation
      .map((file) => repo.read(file) ?? "")
      .join("\n");

    return settings.flatMap(({ file, pattern }) => {
      const names = new Set(
        [
          ...(repo.read(file) ?? "").matchAll(new RegExp(pattern, "gm"))
        ].flatMap(([, name]) => name ?? [])
      );

      return names.size === 0
        ? [{ file, message: `No setting matches ${pattern}.` }]
        : [...names]
            .filter((name) => !new RegExp(`\\b${name}\\b`).test(documented))
            .map((name) => ({
              file,
              message: `Describe ${name} in ${documentation.join(" or ")}.`
            }));
    });
  }
});

export const compilerSettings = defineRule({
  description: "The compiler keeps the settings named here.",
  defaults: {
    file: "tsconfig.json",
    settings: { strict: true } as Readonly<Record<string, unknown>>
  },
  run: (repo, { file, settings }) => {
    const actual = at(readJson(repo, file), "compilerOptions");

    return Object.entries(settings)
      .filter(([name, value]) => actual[name] !== value)
      .map(([name, value]) => ({
        file,
        message: `Set ${name} to ${JSON.stringify(value)}.`
      }));
  }
});

export const lintPluginsUsed = defineRule({
  description: "Every installed ESLint plugin is part of the lint config.",
  defaults: {
    config: ["eslint.config.{js,mjs,ts}"] as readonly string[],
    ignore: [] as readonly string[]
  },
  run: (repo, { config, ignore }) => {
    const text = repo
      .files(config)
      .map((file) => repo.read(file))
      .join("\n");

    return Object.keys(at(readJson(repo, "package.json"), "devDependencies"))
      .filter(
        (name) =>
          /(?:^|\/)eslint-plugin(?:-|$)/.test(name) &&
          !ignore.includes(name) &&
          !text.includes(name)
      )
      .map((name) => ({
        file: "package.json",
        message: `${name} is installed but the lint config doesn't use it.`
      }));
  }
});

export const agentIndex = defineRule({
  description: "The file agents read first is a short index.",
  defaults: { file: "AGENTS.md", lines: 60 },
  run: (repo, { file, lines }) => {
    const length = repo.read(file)?.trimEnd().split("\n").length;

    if (length === undefined) {
      return [{ file, message: "It isn't there." }];
    }

    return length > lines
      ? [
          {
            file,
            message: `It has ${length} lines, at most ${lines} fit. Turn rules into checks, and move the rest to a page per task.`
          }
        ]
      : [];
  }
});

export const linksExist = defineRule({
  description: "Links between the repo's documents lead somewhere.",
  defaults: {
    files: ["*.md", "docs/**/*.md"] as readonly string[],
    ignore: [] as readonly string[]
  },
  run: (repo, { files, ignore }) =>
    repo.files(files, ignore).flatMap((file) =>
      [
        ...(repo.read(file) ?? "").matchAll(/\]\(<?([^)\s>]+)>?[^)]*\)/g)
      ].flatMap(([, link = ""]) => {
        const path = decodeURI(link.split("#")[0] ?? "");

        if (path === "" || /^[a-z][a-z\d+.-]*:/i.test(path)) {
          return [];
        }

        return repo.exists(
          path.startsWith("/")
            ? path.slice(1)
            : normalize(join(dirname(file), path))
        )
          ? []
          : [{ file, message: `The link to ${link} leads nowhere.` }];
      })
    )
});

export const noHiddenFiles = defineRule({
  description:
    "Two files don't differ only in .ts and .tsx: TypeScript would skip one.",
  defaults: {
    files: ["**/*.{cts,mts,ts,tsx}"] as readonly string[]
  },
  run: (repo, { files }) => {
    const seen = new Map<string, string>();

    return repo.files(files).flatMap((file) => {
      const name = file.replace(/(?:\.d)?\.[cm]?tsx?$/, "");
      const other = seen.get(name);
      seen.set(name, other ?? file);

      return other === undefined
        ? []
        : [
            {
              file,
              message: `Rename it: next to ${other}, TypeScript doesn't check it.`
            }
          ];
    });
  }
});
