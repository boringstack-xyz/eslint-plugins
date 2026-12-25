import { at, readJson, strings, workflows } from "../parsers";
import { defineRule, type IViolation } from "../types";

const COMMIT = /@[0-9a-f]{40}$/;
const DIGEST = /@sha256:[0-9a-f]{64}$/;
/** Values that someone outside the workflow chooses. */
const OUTSIDE_VALUE =
  /\$\{\{[^}]*\b(?:github\.event\.(?:client_payload|comment\.body|commits|head_commit|issue\.(?:body|title)|pages|pull_request\.(?:body|head\.(?:label|ref)|title)|review\.body|review_comment\.body)|github\.head_ref|inputs\.)/;

export const workflowPermissions = defineRule({
  description: "Every workflow says which permissions its token has.",
  defaults: {},
  run: (repo) =>
    workflows(repo)
      .filter(
        ({ content, jobs }) =>
          jobs.length > 0 && content["permissions"] === undefined
      )
      .map(({ file }) => ({
        file,
        message: "Add a top-level `permissions:`, starting at `contents: read`."
      }))
});

export const actionsPinned = defineRule({
  description: "Actions from elsewhere are pinned to a commit, not to a tag.",
  defaults: {},
  run: (repo) =>
    workflows(repo).flatMap(({ file, jobs, steps }) =>
      [...jobs.map(([, job]) => job), ...steps.map(({ step }) => step)].flatMap(
        ({ uses }) =>
          typeof uses === "string" &&
          !uses.startsWith("./") &&
          !COMMIT.test(uses)
            ? [
                {
                  file,
                  message: `Pin ${uses} to the 40 characters of a commit.`
                }
              ]
            : []
      )
    )
});

export const jobTimeouts = defineRule({
  description: "Every job ends after a set time, not after GitHub's 6 hours.",
  defaults: {},
  run: (repo) =>
    workflows(repo).flatMap(({ file, jobs }) =>
      jobs.flatMap(([name, job]) =>
        job["uses"] === undefined && job["timeout-minutes"] === undefined
          ? [{ file, message: `Give the job "${name}" a \`timeout-minutes\`.` }]
          : []
      )
    )
});

export const runnerPinned = defineRule({
  description: "Jobs name the version of the system they run on.",
  defaults: {},
  run: (repo) =>
    workflows(repo).flatMap(({ file, jobs }) =>
      jobs.flatMap(([name, job]) =>
        [job["runs-on"]]
          .flat()
          .some((label) => String(label).endsWith("-latest"))
          ? [
              {
                file,
                message: `The job "${name}" runs on a moving version. Name one, such as ubuntu-24.04.`
              }
            ]
          : []
      )
    )
});

export const cancelStated = defineRule({
  description:
    "A workflow that groups its runs says if a new one cancels the old.",
  defaults: {},
  run: (repo) =>
    workflows(repo).flatMap(({ content, file, jobs }) =>
      [content, ...jobs.map(([, job]) => job)].flatMap(({ concurrency }) =>
        concurrency !== undefined &&
        at(concurrency)["cancel-in-progress"] === undefined
          ? [{ file, message: "Add `cancel-in-progress` to `concurrency`." }]
          : []
      )
    )
});

export const noOutsideValuesInScripts = defineRule({
  description: "Values from outside reach a workflow's script as variables.",
  defaults: {},
  run: (repo) =>
    workflows(repo).flatMap(({ file, steps }) =>
      steps.flatMap(({ job, step }) =>
        typeof step["run"] === "string" && OUTSIDE_VALUE.test(step["run"])
          ? [
              {
                file,
                message: `A script in "${job}" contains a value that someone outside chooses, so they can run commands. Pass it through \`env\`.`
              }
            ]
          : []
      )
    )
});

export const imagesPinned = defineRule({
  description: "Container images are pinned by digest.",
  defaults: { dockerfiles: ["**/Dockerfile*"] as readonly string[] },
  run: (repo, { dockerfiles }) => {
    const fromWorkflows = workflows(repo).flatMap(({ file, jobs }) =>
      jobs.flatMap(([, job]) =>
        [job["container"], ...Object.values(at(job, "services"))].flatMap(
          (container) => {
            const image =
              typeof container === "string"
                ? container
                : at(container)["image"];

            return typeof image === "string" ? [{ file, image }] : [];
          }
        )
      )
    );
    const fromDockerfiles = repo.files(dockerfiles).flatMap((file) => {
      const stages = new Set<string>(["scratch"]);

      return [
        ...(repo.read(file) ?? "").matchAll(
          /^FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/gim
        )
      ].flatMap(([, image = "", stage]) => {
        const isStage = stages.has(image);
        stages.add(stage ?? "");

        return isStage ? [] : [{ file, image }];
      });
    });

    return [...fromWorkflows, ...fromDockerfiles]
      .filter(({ image }) => !DIGEST.test(image) && !image.startsWith("$"))
      .map(({ file, image }) => ({
        file,
        message: `Pin ${image} by its digest: ${image}@sha256:...`
      }));
  }
});

const major = (version: unknown): string | undefined =>
  /\d+/.exec(String(version ?? ""))?.[0];

export const oneRuntimeVersion = defineRule({
  description:
    "Node and pnpm have the same major version in package.json, .nvmrc, Docker and the workflows.",
  defaults: { dockerfiles: ["**/Dockerfile*"] as readonly string[] },
  run: (repo, { dockerfiles }) => {
    const pkg = readJson(repo, "package.json");
    const wanted = {
      node: major(at(pkg, "engines")["node"]),
      pnpm: major(
        /^pnpm@/.test(String(pkg["packageManager"]))
          ? pkg["packageManager"]
          : undefined
      )
    };
    const found: { file: string; tool: "node" | "pnpm"; version: unknown }[] = [
      { file: ".nvmrc", tool: "node", version: repo.read(".nvmrc") }
    ];

    for (const { file, steps } of workflows(repo)) {
      for (const { step } of steps) {
        const uses = String(step["uses"] ?? "");
        const settings = at(step, "with");

        if (uses.startsWith("actions/setup-node@")) {
          found.push({ file, tool: "node", version: settings["node-version"] });
        } else if (uses.startsWith("pnpm/action-setup@")) {
          found.push({ file, tool: "pnpm", version: settings["version"] });
        }
      }
    }

    for (const file of repo.files(dockerfiles)) {
      for (const [, version] of (repo.read(file) ?? "").matchAll(
        /^FROM\s+(?:--\S+\s+)*(?:\S+\/)?node:(\S+)/gim
      )) {
        found.push({ file, tool: "node", version });
      }
    }

    return found.flatMap(({ file, tool, version }) => {
      const actual = major(version);

      return actual !== undefined &&
        wanted[tool] !== undefined &&
        actual !== wanted[tool]
        ? [
            {
              file,
              message: `${tool} is ${actual} here and ${wanted[tool]} in package.json.`
            }
          ]
        : [];
    });
  }
});

export const commandsInCi = defineRule({
  description: "The commands that guard the repo run in its workflows.",
  defaults: { commands: [] as readonly string[] },
  run: (repo, { commands }) => {
    const scripts = workflows(repo).flatMap(({ steps }) =>
      steps.flatMap(({ step }) => String(step["run"] ?? "").split("\n"))
    );

    return commands.flatMap((command): IViolation[] =>
      scripts.some((line) => line.trim().startsWith(command))
        ? []
        : [
            {
              file: ".github/workflows",
              message: `No workflow runs \`${command}\`.`
            }
          ]
    );
  }
});

export const exactVersions = defineRule({
  description: "Dependencies have one exact version.",
  defaults: { files: ["package.json"] as readonly string[] },
  run: (repo, { files }) =>
    repo.files(files).flatMap((file) => {
      const pkg = readJson(repo, file);

      return ["dependencies", "devDependencies"].flatMap((section) =>
        strings(at(pkg, section))
          .filter(
            ([, version]) =>
              !/^(?:\d+\.\d+\.\d+(?:[-+][\w.-]+)?|(?:file|link|workspace):.*|npm:(?:@[^@]+|[^@]+)@\d+\.\d+\.\d+(?:[-+][\w.-]+)?)$/.test(
                version
              )
          )
          .map(([name, version]) => ({
            file,
            message: `${name} is "${version}". Write one exact version.`
          }))
      );
    })
});

export const oneLibraryPerJob = defineRule({
  description: "Two libraries for the same job aren't installed together.",
  defaults: { groups: [] as readonly (readonly string[])[] },
  run: (repo, { groups }) => {
    const pkg = readJson(repo, "package.json");
    const installed = new Set(
      ["dependencies", "devDependencies"].flatMap((section) =>
        Object.keys(at(pkg, section))
      )
    );

    return groups.flatMap((group) => {
      const both = group.filter((name) => installed.has(name));

      return both.length > 1
        ? [{ file: "package.json", message: `Keep one of ${both.join(", ")}.` }]
        : [];
    });
  }
});
