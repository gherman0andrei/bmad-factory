# bmad-factory

An AI software factory that combines the **[BMAD Method](https://docs.bmad-method.org) 7.1.0** (the agents and workflows: PM, Architect, Product Owner, Developer, code review) with **[Sandcastle](https://github.com/ai-hero/sandcastle)** (sandboxed, parallel agent runs). It takes a one-page brief and turns it into merged code deployed to a dev environment in three workflows:

| # | Workflow | Command | BMAD agent | Result |
|---|---|---|---|---|
| 1 | Brief → PRD | `npm run factory:prd` | PM (John), template `prd` | `_bmad-output/<initiative>/prd-…/` |
| 2 | PRD → Architecture | `npm run factory:architecture` | Architect (Winston), template `arch-spine` | `_bmad-output/<initiative>/arch-spine-…/` |
| 3 | Delivery | `npm run factory:delivery` | PO (Sofia), `bmad-build-auto`, `bmad-code-review` | Story PRs merged to `main`, then CI deploys to dev |

Workflows 1 and 2 each have two modes: **interactive** (a live session where you answer the agent's questions) and **approval** (the agent drafts unattended and opens a pull request; merging it is the approval). Each workflow only starts once the previous one's output is on `main`.

For the full flow with diagrams see [docs/WORKFLOW.md](docs/WORKFLOW.md). The editable diagram is [docs/workflow.excalidraw](docs/workflow.excalidraw).

## Prerequisites

- **Node.js 22+**, **Docker** (running), **git**, and **[uv](https://docs.astral.sh/uv/)** on your machine. BMAD's helper scripts run with `uv`.
- A **GitHub repository** for this project. Pull requests are opened and merged from inside the sandbox, so you don't need the `gh` CLI locally.
- A **Claude** credential and a **GitHub token** (next section).

## Setup (once)

```sh
npm install

# 1. Credentials for the sandbox
cp .sandcastle/.env.example .sandcastle/.env
#    CLAUDE_CODE_OAUTH_TOKEN  run `claude setup-token`, or set ANTHROPIC_API_KEY instead
#    GH_TOKEN                 fine-grained token for this repo: Contents + Pull requests (read/write),
#                             Checks + Actions + Metadata (read)

# 2. Build the sandbox image (Node, git, gh, uv, Claude Code)
npm run sandbox:build

# 3. Commit and push to GitHub
git add -A && git commit -m "Initial factory setup"
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Recommended on GitHub:

- **Settings → Branches:** protect `main` and require the **CI / verify** check. Story PRs then can't merge with red CI.
- **Settings → Environments:** create an environment called **`dev`** and add your deployment secrets to it.

To use a different model, set `SANDCASTLE_MODEL` before running (default: `claude-opus-5-5`).

## Workflow 1 — Brief → PRD

Write a brief: copy [docs/brief.example.md](docs/brief.example.md) to `docs/brief.md` and edit it. Then run:

```sh
# Interactive: the PM asks you about gaps, writes the PRD and commits it on main
npm run factory:prd -- --brief docs/brief.md

# Approval: the PM drafts unattended and opens a PR on bmad/prd-<initiative>
npm run factory:prd -- --brief docs/brief.md --mode approval
```

- This creates the BMAD **initiative** (named from the brief's first heading, or `--name "..."`) and makes it active for every later workflow.
- **Interactive mode:** answer the questions. When the agent says the PRD is committed, type `/exit`, then `git push`.
- **Approval mode:** review the PR.
  - **To approve,** merge it.
  - **To request changes,** leave review comments, then run the same command again. The agent reads your comments and revises the same PR.
  - The PR description lists every assumption the agent made and every open question.

## Workflow 2 — PRD → Architecture

Needs the PRD on `main`: either a merged approval PR, or a pushed interactive commit.

```sh
git checkout main && git pull
npm run factory:architecture                    # interactive
npm run factory:architecture -- --mode approval # PR on bmad/architecture-<initiative>
```

Approval and revision work exactly as in workflow 1.

## Workflow 3 — Delivery

Needs the PRD and the architecture on `main`.

```sh
git checkout main && git pull
npm run factory:delivery
npm run factory:delivery -- --concurrency 2 --max-rounds 5   # optional limits
npm run factory:delivery -- --skip-backlog                   # backlog already exists
```

What happens:

1. **Backlog:** the PO agent slices the initiative into epics and refined stories with Given/When/Then criteria and dependencies, in the repo ticket tree (`_bmad-output/<initiative>/tickets/`). It's shipped as a PR that merges once CI passes.
2. **Rounds:** `tickets.py next` picks the stories that are ready. For each one, **in parallel**, in its own sandbox and `story/<ref>` branch:
   - **build** with `bmad-build-auto`: plan, code, tests, and its own review
   - **review** with `bmad-code-review`: high and medium findings get fixed
   - **accept:** the story is marked `done` on its branch
3. **Pull requests:** each story's PR waits for CI, then squash-merges. A merge conflict or failing CI gets one automatic repair attempt. Merging is what marks a story done on `main`, and that unblocks the stories that depend on it in the next round.
4. **Deploy:** `.github/workflows/deploy-dev.yml` deploys `main` to the **dev** environment after CI passes. It contains a placeholder deploy step: replace it with your real deployment.

The run ends with a report per story: merged, checks-failed, conflict, or blocked (with BMAD's reason).

- **Stories that need a person** (`hitl`, or a plan checkpoint) are skipped and listed in the report. Build them with BMAD interactively (for example `claude`, then ask for `bmad-build` on that ticket), then run delivery again.
- **Blocked stories** keep BMAD's reason in their plan file. Fix the cause, run `uv run _bmad/method/scripts/tickets.py mark <ref> draft`, and run delivery again.

## Where things live

| Path | What |
|---|---|
| `.sandcastle/prd.mts`, `architecture.mts`, `delivery.mts` | The three workflows |
| `.sandcastle/lib.mts` | Shared helpers: initiative, gates, PRs, planning step |
| `.sandcastle/prompts/` | One prompt per agent step |
| `.sandcastle/Dockerfile` | Sandbox image (adds `uv` for BMAD) |
| `.sandcastle/logs/` | One log file per agent run |
| `.claude/skills/` | BMAD 7.1.0 skills (installed with `--copy`) |
| `_bmad/` | BMAD config and scripts; `_bmad/custom/config.toml` holds the active initiative |
| `_bmad-output/` | Everything BMAD produces: PRD, architecture, epics, stories, build plans |
| `.github/workflows/` | `ci.yml` (PR + main checks) and `deploy-dev.yml` |

## Using BMAD directly

The BMAD skills also work in a normal Claude Code session in this folder. For example, run `claude` and say "bmad help", "what's next", or "run a retrospective on epic …". Update BMAD with `npx bmad-method update`.
