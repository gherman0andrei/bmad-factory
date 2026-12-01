// Shared helpers for the three BMAD × Sandcastle workflows:
//   prd.mts           brief → PRD                (BMAD PM, "John")
//   architecture.mts  PRD → architecture spine   (BMAD Architect, "Winston")
//   delivery.mts      epics → stories → build → review → PR → merge (PO "Sofia", Dev "Amelia")
//
// Host needs: Node, Docker, git, uv. Everything that talks to GitHub (push, PRs,
// CI checks, merges) runs inside the sandbox, where `gh` and GH_TOKEN live.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as sandcastle from "@ai-hero/sandcastle";
import { docker } from "@ai-hero/sandcastle/sandboxes/docker";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export const MODEL = process.env.SANDCASTLE_MODEL ?? "claude-opus-5-5";
export const IMAGE = "sandcastle:bmad-factory";
export const OUTPUT_DIR = "_bmad-output"; // BMAD core.output_folder
export const TEAM_CONFIG = "_bmad/custom/config.toml"; // committed, so every worktree sees it
export const PROMPTS = "./.sandcastle/prompts";

export const agent = () => sandcastle.claudeCode(MODEL);
export const box = () => docker({ imageName: IMAGE });

// `gh auth setup-git` lets `git push` inside the sandbox use GH_TOKEN. That credential helper
// only covers HTTPS, and the sandbox has no SSH keys, so SSH remotes (git@host:…) are rewritten
// to HTTPS inside the sandbox only — the host's remote config is left alone.
const setupGit = {
  command:
    'h="${GH_HOST:-github.com}"; gh auth setup-git || true; ' +
    'git config --global url."https://$h/".insteadOf "git@$h:"; ' +
    'git config --global --add url."https://$h/".insteadOf "ssh://git@$h/"',
};
export const planningHooks = { sandbox: { onSandboxReady: [setupGit] } };
export const buildHooks = {
  sandbox: { onSandboxReady: [setupGit, { command: "npm ci || npm install" }] },
};

// ---------------------------------------------------------------------------
// Host commands
// ---------------------------------------------------------------------------

export function sh(cmd: string, args: string[]): string {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr ?? String(error);
    throw new Error(`${cmd} ${args.join(" ")} failed:\n${stderr}`);
  }
}

export const git = (...args: string[]) => sh("git", args);

/** Workflows start from an up-to-date, clean main so sandboxes branch from approved work. */
export function requireCleanMain(allowDirty: string[] = []): void {
  const branch = git("rev-parse", "--abbrev-ref", "HEAD");
  if (branch !== "main") throw new Error(`Run this from the main branch (you are on "${branch}").`);
  const dirty = git("status", "--porcelain")
    .split("\n")
    .filter((line) => line && !allowDirty.some((file) => line.slice(3) === file));
  if (dirty.length > 0) {
    throw new Error(`The working tree has uncommitted changes. Commit or stash them first:\n${dirty.join("\n")}`);
  }
  if (git("remote")) git("pull", "--ff-only");
}

export function requireRemote(): void {
  if (!git("remote")) {
    throw new Error("This mode opens pull requests: add a GitHub remote first (git remote add origin …).");
  }
}

/** BMAD's ticket script, run on the host against the main checkout. */
export function tickets(...args: string[]): any {
  return JSON.parse(sh("uv", ["run", "_bmad/method/scripts/tickets.py", "--project-root", process.cwd(), ...args]));
}

// ---------------------------------------------------------------------------
// Initiative (BMAD "active_initiative")
// ---------------------------------------------------------------------------

export const slugify = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function activeInitiative(): string | undefined {
  if (!existsSync(TEAM_CONFIG)) return undefined;
  return /^active_initiative\s*=\s*"([^"]+)"/m.exec(readFileSync(TEAM_CONFIG, "utf8"))?.[1];
}

function setActiveInitiative(folder: string): void {
  const line = `active_initiative = "${folder}"`;
  let text = existsSync(TEAM_CONFIG) ? readFileSync(TEAM_CONFIG, "utf8") : "";
  if (/^active_initiative\s*=.*$/m.test(text)) text = text.replace(/^active_initiative\s*=.*$/m, line);
  else if (/^\[core\]\s*$/m.test(text)) text = text.replace(/^\[core\]\s*$/m, `[core]\n${line}`);
  else text = `[core]\n${line}\n${text ? `\n${text}` : ""}`;
  writeFileSync(TEAM_CONFIG, text);
}

/**
 * Creates `_bmad-output/initiative-<slug>/initiative-<slug>.md` (frontmatter only, as BMAD's
 * initiative reference describes), makes it the active initiative in the committed team config,
 * and commits that plus any extra files (e.g. the brief) so sandbox worktrees can see them.
 */
export function startInitiative(slug: string, title: string, extraFiles: string[] = []): string {
  const folder = `initiative-${slug}`;
  const file = path.join(OUTPUT_DIR, folder, `${folder}.md`);
  if (!existsSync(file)) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `---\ntype: initiative\ntitle: ${JSON.stringify(title)}\nparent: none\n---\n`);
  }
  setActiveInitiative(folder);
  git("add", file, TEAM_CONFIG, ...extraFiles);
  if (git("diff", "--cached", "--name-only")) git("commit", "-m", `chore(bmad): start ${folder}`);
  return folder;
}

export function requireInitiative(): string {
  const folder = activeInitiative();
  if (!folder || !existsSync(path.join(OUTPUT_DIR, folder))) {
    throw new Error("No active initiative. Run the PRD workflow first (npm run factory:prd).");
  }
  return folder;
}

/** BMAD writes each document to its own run folder: `<initiative>/<template>-<slug>/`. */
export function findRun(initiative: string, templatePrefix: string): string | undefined {
  const dir = path.join(OUTPUT_DIR, initiative);
  if (!existsSync(dir)) return undefined;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith(`${templatePrefix}-`)) continue;
    const runDir = path.join(dir, entry.name);
    if (readdirSync(runDir).some((f) => f.endsWith(".md"))) return runDir.split(path.sep).join("/");
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Pull requests (run inside a sandbox, where gh + GH_TOKEN are available)
// ---------------------------------------------------------------------------

type Sandbox = Awaited<ReturnType<typeof sandcastle.createSandbox>>;

/** Single-quotes a value for the sandbox's bash. */
export const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

async function exec(sandbox: Sandbox, command: string) {
  const result = await sandbox.exec(command);
  return { ok: result.exitCode === 0, out: `${result.stdout}\n${result.stderr}`.trim() };
}

/** Pushes the sandbox's branch and opens (or reuses) its PR. Returns the PR number and URL. */
export async function openPullRequest(
  sandbox: Sandbox,
  opts: { branch: string; title: string; body: string },
): Promise<{ number: string; url: string }> {
  const push = await exec(sandbox, `git push --force-with-lease origin HEAD:refs/heads/${opts.branch}`);
  if (!push.ok) throw new Error(`git push failed:\n${push.out}`);

  const existing = await exec(
    sandbox,
    `gh pr list --head ${opts.branch} --state open --json number,url --jq '.[0] | "\\(.number) \\(.url)"'`,
  );
  if (existing.ok && existing.out) {
    const [number = "", url = ""] = existing.out.split(" ");
    return { number, url };
  }
  const created = await sandbox.exec(
    `gh pr create --base main --head ${opts.branch} --title ${quote(opts.title)} --body-file -`,
    { stdin: opts.body },
  );
  if (created.exitCode !== 0) throw new Error(`gh pr create failed:\n${created.stderr}`);
  const url = created.stdout.trim().split("\n").at(-1) ?? "";
  return { number: url.split("/").at(-1) ?? "", url };
}

export type MergeOutcome = "merged" | "checks-failed" | "conflict" | "error";

/** Waits for the PR's CI checks, then squash-merges it. */
export async function waitForChecksAndMerge(sandbox: Sandbox, pr: string): Promise<MergeOutcome> {
  await exec(sandbox, "sleep 15"); // give GitHub a moment to register the checks
  const checks = await exec(sandbox, `timeout 3600 gh pr checks ${pr} --watch --fail-fast`);
  if (!checks.ok && !/no checks reported/i.test(checks.out)) return "checks-failed";

  const merge = await exec(sandbox, `gh pr merge ${pr} --squash`);
  if (merge.ok) return "merged";
  return /conflict|not mergeable/i.test(merge.out) ? "conflict" : "error";
}

// ---------------------------------------------------------------------------
// Planning documents: shared by prd.mts and architecture.mts
// ---------------------------------------------------------------------------

/** BMAD's headless return contract (bmad-facilitate references/headless.md), wrapped in tags. */
const bmadResultSchema = z.object({
  status: z.string(),
  document: z.string().optional(),
  assumptions: z.array(z.unknown()).optional(),
  open_questions: z.array(z.unknown()).optional(),
});

/** The last <bmad-result> block in the agent's output; "unknown" when it is missing or malformed. */
function parseBmadResult(stdout: string): z.infer<typeof bmadResultSchema> {
  const blocks = [...stdout.matchAll(/<bmad-result>([\s\S]*?)<\/bmad-result>/g)];
  const raw = blocks.at(-1)?.[1];
  try {
    return bmadResultSchema.parse(JSON.parse(raw ?? ""));
  } catch {
    return { status: "unknown" };
  }
}

export interface PlanningStep {
  /** Short name used in branch names and messages, e.g. "prd". */
  kind: string;
  /** Human label, e.g. "PRD". */
  label: string;
  /** BMAD agent skill, e.g. "bmad-agent-pm". */
  skill: string;
  /** BMAD template id, e.g. "prd" or "arch-spine". */
  template: string;
  /** What the agent should read, in plain words (paths included). */
  inputs: string;
  initiative: string;
  mode: "interactive" | "approval";
}

export async function runPlanningStep(step: PlanningStep): Promise<void> {
  const promptArgs = {
    SKILL: step.skill,
    TEMPLATE: step.template,
    LABEL: step.label,
    INPUTS: step.inputs,
    INITIATIVE: step.initiative,
  };

  if (step.mode === "interactive") {
    // Live session on the current branch: you answer the agent and approve as you go.
    console.log(`\n=== ${step.label} · interactive ===`);
    console.log("Answer the agent's questions. Type /exit once it has committed the document.\n");
    const result = await sandcastle.interactive({
      name: `${step.kind}-interactive`,
      sandbox: box(),
      agent: agent(),
      hooks: planningHooks,
      promptFile: `${PROMPTS}/planning-interactive.md`,
      promptArgs,
    });
    if (result.commits.length === 0) {
      throw new Error(`The session ended without a commit (exit code ${result.exitCode}).`);
    }
    console.log(`\n${step.label} committed to main. Push it when you are happy with it.`);
    return;
  }

  // Approval mode: the agent drafts unattended on its own branch and opens a PR.
  // Merging the PR is the approval. Re-running while the PR is open revises it
  // from the PR's review comments.
  requireRemote();
  const branch = `bmad/${step.kind}-${step.initiative}`;
  console.log(`\n=== ${step.label} · draft for approval on ${branch} ===\n`);

  const sandbox = await sandcastle.createSandbox({ branch, sandbox: box(), hooks: planningHooks });
  try {
    const run = await sandbox.run({
      name: `${step.kind}-draft`,
      agent: agent(),
      maxIterations: 1,
      idleTimeoutSeconds: 1800,
      promptFile: `${PROMPTS}/planning-approval.md`,
      promptArgs: { ...promptArgs, BRANCH: branch },
    });
    if (run.commits.length === 0) throw new Error(`The agent committed no ${step.label}. See .sandcastle/logs.`);
    const result = parseBmadResult(run.stdout);
    if (result.status === "blocked") throw new Error(`BMAD reported "blocked" for the ${step.label}.`);

    const list = (items: unknown[] | undefined) =>
      items?.length ? items.map((i) => `- ${typeof i === "string" ? i : JSON.stringify(i)}`).join("\n") : "- none";
    const pr = await openPullRequest(sandbox, {
      branch,
      title: `${step.label}: ${step.initiative}`,
      body: [
        `Drafted unattended by BMAD (\`${step.skill}\`, template \`${step.template}\`). Status: **${result.status}**.`,
        result.document ? `Document: \`${result.document}\`` : "",
        `### Assumptions\n${list(result.assumptions)}`,
        `### Open questions\n${list(result.open_questions)}`,
        `### How to approve\n- **Approve:** merge this PR.\n- **Request changes:** leave review comments, then re-run \`npm run factory:${step.kind} -- --mode approval\`. The agent revises this branch from your comments.`,
      ].filter(Boolean).join("\n\n"),
    });
    console.log(`\n${step.label} is ready for review: ${pr.url}`);
    console.log("Merge the PR to approve it, or comment and re-run to revise.");
  } finally {
    await sandbox.close();
  }
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
