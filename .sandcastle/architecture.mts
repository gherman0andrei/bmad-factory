// Workflow 2 — PRD → architecture (BMAD Architect agent "Winston", template `arch-spine`)
//
//   npm run factory:architecture -- [--mode interactive|approval]
//
//   interactive (default): a live session; the architect asks you about trade-offs, then
//                          writes and commits the architecture spine on main.
//   approval:              drafted unattended on branch bmad/architecture-<initiative> with a PR.
//                          Merge the PR to approve; comment on it and re-run to revise.
//
// Gate: the PRD from workflow 1 must already be on main (approved).

import { parseArgs } from "node:util";
import { findRun, requireCleanMain, requireInitiative, runPlanningStep } from "./lib.mts";

const { values } = parseArgs({ options: { mode: { type: "string", default: "interactive" } } });
const mode = values.mode;
if (mode !== "interactive" && mode !== "approval") throw new Error(`--mode must be interactive or approval, not "${mode}"`);

requireCleanMain();
const initiative = requireInitiative();
const prd = findRun(initiative, "prd");
if (!prd) {
  throw new Error(`No approved PRD on main for ${initiative}. Finish workflow 1 (and merge its PR) first.`);
}

await runPlanningStep({
  kind: "architecture",
  label: "Architecture",
  skill: "bmad-agent-architect",
  template: "arch-spine",
  inputs: `the approved PRD in \`${prd}/\`, the initiative file, and the existing repository`,
  initiative,
  mode,
});
