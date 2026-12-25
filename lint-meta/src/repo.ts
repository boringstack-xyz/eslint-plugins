import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { globSync } from "tinyglobby";

import type { IRepo } from "./types";

const NEVER = ["**/node_modules/**", "**/dist/**", "**/build/**", ".git/**"];

export function openRepo(root: string): IRepo {
  const texts = new Map<string, string | undefined>();

  return {
    exists: (path) => existsSync(join(root, path)),
    files: (patterns, ignore = []) =>
      globSync([...patterns], {
        cwd: root,
        dot: true,
        ignore: [...NEVER, ...ignore]
      }).sort(),
    read: (path) => {
      if (!texts.has(path)) {
        const full = join(root, path);
        texts.set(
          path,
          existsSync(full) ? readFileSync(full, "utf8") : undefined
        );
      }

      return texts.get(path);
    }
  };
}
