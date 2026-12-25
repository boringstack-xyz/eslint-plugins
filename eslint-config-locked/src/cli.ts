#!/usr/bin/env node
import { run } from "./run";

void run(process.argv.slice(2), process.cwd()).then(({ code, output }) => {
  (code === 0 ? process.stdout : process.stderr).write(`${output}\n`);
  process.exitCode = code;
});
