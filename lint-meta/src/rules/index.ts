import {
  actionsPinned,
  cancelStated,
  commandsInCi,
  exactVersions,
  imagesPinned,
  jobTimeouts,
  noOutsideValuesInScripts,
  oneLibraryPerJob,
  oneRuntimeVersion,
  runnerPinned,
  workflowPermissions
} from "./ci";
import {
  agentIndex,
  compilerSettings,
  documentedSettings,
  generatedFiles,
  helpersHaveOneHome,
  linksExist,
  lintPluginsUsed,
  logicHasTest,
  noHiddenFiles,
  noSuppressionComments,
  skippedTestsTracked
} from "./source";

export const rules = {
  "actions-pinned": actionsPinned,
  "agent-index": agentIndex,
  "cancel-stated": cancelStated,
  "commands-in-ci": commandsInCi,
  "compiler-settings": compilerSettings,
  "documented-settings": documentedSettings,
  "exact-versions": exactVersions,
  "generated-files": generatedFiles,
  "helpers-have-one-home": helpersHaveOneHome,
  "images-pinned": imagesPinned,
  "job-timeouts": jobTimeouts,
  "links-exist": linksExist,
  "lint-plugins-used": lintPluginsUsed,
  "logic-has-test": logicHasTest,
  "no-hidden-files": noHiddenFiles,
  "no-outside-values-in-scripts": noOutsideValuesInScripts,
  "no-suppression-comments": noSuppressionComments,
  "one-library-per-job": oneLibraryPerJob,
  "one-runtime-version": oneRuntimeVersion,
  "runner-pinned": runnerPinned,
  "skipped-tests-tracked": skippedTestsTracked,
  "workflow-permissions": workflowPermissions
};

export type RuleName = keyof typeof rules;
