// Workflow 1 — brief → PRD (BMAD PM agent "John", template `prd`)
//
//   npm run factory:prd -- --brief docs/brief.md [--name "Task Tracker"] [--mode interactive|approval]
//
//   interactive (default): a live Claude Code session in the sandbox. The PM asks you about
//                          gaps in the brief, writes the PRD and commits it on main.
//   approval:              the PM drafts unattended on branch bmad/prd-<initiative> and opens a PR.
//                          Merge the PR to approve; comment on it and re-run to revise.
//
// It also creates the BMAD initiative the later workflows build on.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { requireCleanMain, runPlanningStep, slugify, startInitiative } from "./lib.mts";

const { values } = parseArgs({
  options: {
    brief: { type: "string" },
    name: { type: "string" },
    mode: { type: "string", default: "interactive" },
  },
});

if (!values.brief) {
  throw new Error('Usage: npm run factory:prd -- --brief <path> [--name "<initiative name>"] [--mode interactive|approval]');
}
const mode = values.mode;
if (mode !== "interactive" && mode !== "approval") throw new Error(`--mode must be interactive or approval, not "${mode}"`);

const briefAbsolute = path.resolve(values.brief);
if (!existsSync(briefAbsolute)) throw new Error(`Brief not found: ${briefAbsolute}`);
const briefPath = path.relative(process.cwd(), briefAbsolute).split(path.sep).join("/");
if (briefPath.startsWith("..")) throw new Error("The brief must be inside this repository.");

// The brief may be new and uncommitted: allow that one file, then commit it with the initiative.
requireCleanMain([briefPath]);

const title =
  values.name ?? /^#\s+(.+)$/m.exec(readFileSync(briefAbsolute, "utf8"))?.[1]?.replace(/^project brief:\s*/i, "") ??
  path.basename(briefPath, path.extname(briefPath));
const initiative = startInitiative(slugify(title), title, [briefPath]);
console.log(`Active initiative: ${initiative}`);

await runPlanningStep({
  kind: "prd",
  label: "PRD",
  skill: "bmad-agent-pm",
  template: "prd",
  inputs: `the project brief at \`${briefPath}\`, plus the existing repository`,
  initiative,
  mode,
});
