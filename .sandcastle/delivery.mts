// Workflow 3 — delivery: epics → stories → build → review → PR → merge (→ CI deploys to dev)
//
//   npm run factory:delivery -- [--max-rounds 10] [--concurrency 3] [--skip-backlog]
//
//   A. Backlog   BMAD PO ("Sofia") slices the initiative into epics and refined stories in the
//                repo ticket tree. Shipped as a PR that merges once CI is green.
//   B. Rounds    `tickets.py next` lists the stories that are ready. For each one, in parallel,
//                in its own sandbox and branch story/<ref>:
//                  build   → `bmad-build-auto` (plan, code, test, its own review, local commits)
//                  review  → `bmad-code-review`, high/medium findings fixed by the agent
//                  accept  → story marked done on the branch (merging the PR = acceptance)
//                Then each PR is opened, waits for CI, and is squash-merged. A merge conflict or
//                red CI gets one automatic repair attempt.
//   C. Deploy    The GitHub Actions workflow `deploy-dev.yml` deploys main to dev after CI.
//
// Gate: the PRD and architecture must already be on main (approved).

import { existsSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import * as sandcastle from "@ai-hero/sandcastle";
import {
  type MergeOutcome,
  OUTPUT_DIR,
  PROMPTS,
  agent,
  box,
  buildHooks,
  findRun,
  git,
  openPullRequest,
  planningHooks,
  quote,
  requireCleanMain,
  requireInitiative,
  requireRemote,
  slugify,
  tickets,
  waitForChecksAndMerge,
} from "./lib.mts";

const { values } = parseArgs({
  options: {
    "max-rounds": { type: "string", default: "10" },
    concurrency: { type: "string", default: "3" },
    "skip-backlog": { type: "boolean", default: false },
  },
});
const MAX_ROUNDS = Number(values["max-rounds"]);
const CONCURRENCY = Number(values.concurrency);

// Copy host node_modules into each story worktree; the npm hook tops it up for Linux.
const copyToWorktree = existsSync("node_modules") ? ["node_modules"] : [];

// ---------------------------------------------------------------------------
// Gates
// ---------------------------------------------------------------------------

requireRemote();
requireCleanMain();
const initiative = requireInitiative();
const prd = findRun(initiative, "prd");
const architecture = findRun(initiative, "arch-spine");
if (!prd || !architecture) {
  throw new Error(
    `Delivery needs an approved PRD and architecture on main for ${initiative} ` +
      `(found PRD: ${prd ?? "no"}, architecture: ${architecture ?? "no"}). Run workflows 1 and 2 first.`,
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type Sandbox = Awaited<ReturnType<typeof sandcastle.createSandbox>>;

interface TicketRow {
  ref: string;
  title?: string;
  hitl?: boolean;
  plan_checkpoint?: boolean;
}

interface StoryResult {
  ref: string;
  title: string;
  branch: string;
  status: string; // built | blocked | pr-open | error | …
  reason?: string;
  pr?: string;
  outcome?: MergeOutcome;
}

const storyBranch = (ref: string) => `story/${slugify(ref)}`;

/** Runs `fn` over `items` with at most `limit` running at once. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  });
  await Promise.all(workers);
  return results;
}

/** The ticket's current row, read inside the sandbox (its branch may be ahead of main). */
async function findTicket(sandbox: Sandbox, ref: string): Promise<Record<string, any>> {
  const result = await sandbox.exec(
    `uv run --quiet _bmad/method/scripts/tickets.py --project-root . find ${quote(ref)}`,
  );
  if (result.exitCode !== 0) return { status: "error", blocked_reason: result.stderr };
  return JSON.parse(result.stdout);
}

/**
 * Pushes a branch, opens its PR, waits for CI and merges. On a conflict or red CI,
 * one repair agent runs in the same sandbox and the merge is retried once.
 */
async function ship(
  sandbox: Sandbox,
  opts: { branch: string; title: string; body: string },
): Promise<{ pr: string; outcome: MergeOutcome }> {
  const pr = await openPullRequest(sandbox, opts);
  console.log(`  PR ${pr.url} — waiting for CI`);
  let outcome = await waitForChecksAndMerge(sandbox, pr.number);

  if (outcome === "conflict" || outcome === "checks-failed") {
    console.log(`  ${opts.branch}: ${outcome}, running one repair attempt`);
    await sandbox.run({
      name: `fix ${opts.branch}`,
      agent: agent(),
      maxIterations: 1,
      idleTimeoutSeconds: 1800,
      promptFile: `${PROMPTS}/fix-pr.md`,
      promptArgs: { BRANCH: opts.branch, PR: pr.number, PROBLEM: outcome },
    });
    await openPullRequest(sandbox, opts); // pushes the repair
    outcome = await waitForChecksAndMerge(sandbox, pr.number);
  }
  return { pr: pr.url, outcome };
}

// ---------------------------------------------------------------------------
// A. Backlog: epics and refined stories (BMAD PO)
// ---------------------------------------------------------------------------

const backlogFile = path.join(OUTPUT_DIR, initiative, "tickets", "tickets.toml");

if (!values["skip-backlog"] && !existsSync(backlogFile)) {
  const branch = `bmad/backlog-${initiative}`;
  console.log(`\n=== A. Backlog: slicing ${initiative} into epics and stories (${branch}) ===\n`);

  const sandbox = await sandcastle.createSandbox({ branch, sandbox: box(), hooks: planningHooks });
  try {
    const run = await sandbox.run({
      name: "backlog",
      agent: agent(),
      maxIterations: 1,
      idleTimeoutSeconds: 1800,
      promptFile: `${PROMPTS}/backlog.md`,
      promptArgs: { INITIATIVE: initiative, PRD: prd, ARCHITECTURE: architecture },
    });
    if (run.commits.length === 0) throw new Error("The PO agent committed no backlog. See .sandcastle/logs.");

    const { pr, outcome } = await ship(sandbox, {
      branch,
      title: `Backlog: ${initiative}`,
      body: `Epics and refined stories for \`${initiative}\`, sliced by BMAD's PO agent from the approved PRD and architecture.`,
    });
    if (outcome !== "merged") throw new Error(`Backlog PR did not merge (${outcome}): ${pr}`);
  } finally {
    await sandbox.close();
  }
  git("pull", "--ff-only");
}

if (!existsSync(backlogFile)) throw new Error(`No backlog found at ${backlogFile}.`);

// ---------------------------------------------------------------------------
// B. Rounds: build → review → PR → merge, for every ready story
// ---------------------------------------------------------------------------

async function buildStory(row: TicketRow): Promise<StoryResult> {
  const base = { ref: row.ref, title: row.title ?? row.ref, branch: storyBranch(row.ref) };
  const sandbox = await sandcastle.createSandbox({
    branch: base.branch,
    sandbox: box(),
    hooks: buildHooks,
    copyToWorktree,
  });
  try {
    // A PR from an earlier run is still open: don't build twice, just try to merge it.
    const open = await sandbox.exec(`gh pr list --head ${base.branch} --state open --json number --jq length`);
    if (open.exitCode === 0 && open.stdout.trim() !== "0") return { ...base, status: "pr-open" };

    await sandbox.run({
      name: `build ${row.ref}`,
      agent: agent(),
      maxIterations: 1,
      idleTimeoutSeconds: 1800,
      promptFile: `${PROMPTS}/build-story.md`,
      promptArgs: { TICKET_REF: row.ref },
    });

    const ticket = await findTicket(sandbox, row.ref);
    if (ticket.status !== "built") {
      return { ...base, status: ticket.status ?? "unknown", reason: ticket.blocked_reason };
    }

    await sandbox.run({
      name: `review ${row.ref}`,
      agent: agent(),
      maxIterations: 1,
      idleTimeoutSeconds: 1800,
      promptFile: `${PROMPTS}/review-story.md`,
      promptArgs: { TICKET_REF: row.ref, BRANCH: base.branch },
    });

    // Merging the PR is the acceptance, so the branch carries the story's `done`.
    const accept = await sandbox.exec(
      `uv run --quiet _bmad/method/scripts/tickets.py --project-root . mark ${quote(row.ref)} done` +
        ` && git add -A ${OUTPUT_DIR} && git commit -m ${quote(`chore(bmad): accept ${row.ref}`)}`,
    );
    if (accept.exitCode !== 0) return { ...base, status: "error", reason: accept.stderr };
    return { ...base, status: "built" };
  } catch (error) {
    return { ...base, status: "error", reason: String(error) };
  } finally {
    await sandbox.close();
  }
}

async function shipStory(story: StoryResult): Promise<StoryResult> {
  const sandbox = await sandcastle.createSandbox({ branch: story.branch, sandbox: box(), hooks: planningHooks });
  try {
    const { pr, outcome } = await ship(sandbox, {
      branch: story.branch,
      title: `${story.ref}: ${story.title}`,
      body:
        `Story \`${story.ref}\` from \`${initiative}\`, built with \`bmad-build-auto\` and reviewed with ` +
        `\`bmad-code-review\` in a Sandcastle sandbox. The story's plan file is marked done on this branch; ` +
        `merging this PR accepts it.`,
    });
    return { ...story, pr, outcome };
  } catch (error) {
    return { ...story, outcome: "error", reason: String(error) };
  } finally {
    await sandbox.close();
  }
}

const report: StoryResult[] = [];

for (let round = 1; round <= MAX_ROUNDS; round++) {
  git("pull", "--ff-only");
  const next = tickets("next");
  const ready: TicketRow[] = next.ready_to_start ?? [];
  const needsPerson = ready.filter((r) => r.hitl || r.plan_checkpoint);
  const runnable = ready.filter((r) => !r.hitl && !r.plan_checkpoint);

  console.log(`\n=== B. Round ${round}/${MAX_ROUNDS}: ${runnable.length} story(ies) ready ===`);
  for (const r of needsPerson) console.log(`  skipped ${r.ref}: needs a person (hitl or plan checkpoint)`);
  for (const r of next.ready_to_refine ?? []) console.log(`  ${r.ref}: needs refining by the PO first`);
  if (runnable.length === 0) break;

  const built = await mapLimit(runnable, CONCURRENCY, buildStory);
  for (const story of built) {
    if (story.status === "built" || story.status === "pr-open") {
      console.log(`\n  shipping ${story.ref} (${story.branch})`);
      report.push(await shipStory(story)); // one at a time, so each merge sees the previous one
    } else {
      console.log(`\n  ${story.ref}: ${story.status}${story.reason ? ` — ${story.reason}` : ""}`);
      report.push(story);
    }
  }

  if (!built.some((s) => s.status === "built" || s.status === "pr-open")) break; // nothing moved
}

git("pull", "--ff-only");

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

console.log("\n=== Delivery report ===");
for (const s of report) {
  const result = s.outcome ?? s.status;
  console.log(`  ${s.ref.padEnd(28)} ${result.padEnd(14)} ${s.pr ?? s.reason ?? ""}`);
}
const remaining = tickets("status");
console.log(`\nTicket tree: ${JSON.stringify(remaining.counts ?? remaining.summary ?? {}, null, 0)}`);
console.log("Merged stories deploy to dev through .github/workflows/deploy-dev.yml once CI passes on main.");
