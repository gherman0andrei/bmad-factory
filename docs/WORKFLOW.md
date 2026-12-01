# How the factory works

bmad-factory takes a one-page brief to code running in a dev environment in three workflows. **BMAD** decides *what* each agent does: PM, Architect, Product Owner, Developer, code review. **Sandcastle** decides *where and when*: every agent runs in its own Docker sandbox and git branch, several stories build in parallel, and every hand-off goes through git.

![Factory flow](workflow.png)

Editable source: [workflow.excalidraw](workflow.excalidraw). Open it at [excalidraw.com](https://excalidraw.com) or with the VS Code Excalidraw extension.

## At a glance

| Stage | Workflow | Who does it | Human role | Output on `main` |
|---|---|---|---|---|
| Requirements | 1 · `factory:prd` | BMAD PM (John) | answers questions (interactive) **or** approves the PR | `_bmad-output/<initiative>/prd-…/` |
| Architecture | 2 · `factory:architecture` | BMAD Architect (Winston) | same as above | `_bmad-output/<initiative>/arch-spine-…/` |
| Backlog | 3 · `factory:delivery` | BMAD PO (Sofia) | none (optional PR review) | `_bmad-output/<initiative>/tickets/` |
| Development | 3 | `bmad-build-auto` (Amelia's unattended worker) | none | story code + tests |
| Code review | 3 | `bmad-code-review` | none | review fixes |
| Integration | 3 | orchestrator + repair agent | optional PR review | squash-merged PRs |
| Deploy | GitHub Actions | `ci.yml` → `deploy-dev.yml` | none | app on the dev environment |

Grey boxes in the diagram are plain TypeScript in `.sandcastle/*.mts`, not AI. They make the decisions that must be predictable: gates, branch names, which stories are ready, when to merge.

## The rules that hold it together

1. **Git is the only hand-off.** Agents never talk to each other. Each one reads what is on its branch and leaves commits behind.
2. **`main` holds only approved work.** Each workflow refuses to start until the previous one's output is on `main`:
   - Workflow 2 needs a PRD run folder.
   - Workflow 3 needs both the PRD and an architecture run folder.
3. **One initiative at a time.** Workflow 1 creates `_bmad-output/initiative-<slug>/` and records it as `active_initiative` in `_bmad/custom/config.toml`. That file is committed, so every sandbox and worktree sees it.
4. **The ticket tree is the backlog.** Stories, their dependencies (`after`) and their status live in the repository, not in an issue tracker. `bmad-build-auto` records progress with BMAD's `tickets.py`, which only works on the repository store.
5. **Merging is acceptance.** A story's branch marks the story `done`, and the PR only merges after CI passes. So `main` only ever shows a story as done once its code has merged.

## Workflow 1 — Brief → PRD

```sh
npm run factory:prd -- --brief docs/brief.md                  # interactive
npm run factory:prd -- --brief docs/brief.md --mode approval  # unattended + PR
```

1. **Start the initiative.** The orchestrator:
   - names it from the brief's first heading (or `--name`)
   - creates `initiative-<slug>/initiative-<slug>.md`
   - sets `active_initiative`
   - commits that together with the brief
2. **Interactive mode.** `sandcastle.interactive()` opens Claude Code in the sandbox, in your terminal.
   - The PM agent (`bmad-agent-pm` → `bmad-facilitate`, template `prd`) asks you about gaps in the brief one at a time, then writes the PRD.
   - When you confirm, it commits the PRD on `main`. Type `/exit`, then `git push`.
3. **Approval mode.** The PM runs **headless** on branch `bmad/prd-<initiative>`.
   - It doesn't stop for questions. Unclear points become `[ASSUMPTION: …]` tags and open questions, and BMAD returns those in its result.
   - The orchestrator pushes the branch and opens a PR listing every assumption and open question.
   - **Approve:** merge the PR.
   - **Revise:** comment on the PR and run the same command again. The agent finds the open PR, reads the review comments, updates the same document (intent `update`), and pushes to the same PR.

## Workflow 2 — PRD → Architecture

```sh
npm run factory:architecture                     # interactive
npm run factory:architecture -- --mode approval  # unattended + PR
```

This works exactly like workflow 1, with the Architect (`bmad-agent-architect`, template `arch-spine`). Its inputs are the approved PRD, the initiative file and the current repository. It's gated on the PRD being on `main`.

## Workflow 3 — Delivery

```sh
npm run factory:delivery -- [--concurrency 3] [--max-rounds 10] [--skip-backlog]
```

### A. Backlog (once)

The PO agent (`bmad-agent-po`) runs headless on `bmad/backlog-<initiative>`. It:

- writes the initiative's requirements from the PRD
- slices the initiative into epics, and each epic into small vertical-slice stories
- **refines every story** with Given/When/Then acceptance criteria
- sets the build order and `after` dependencies

The backlog goes through the same PR → CI → merge path as code.

### B. Rounds

Each round:

1. Pulls `main` and runs `tickets.py next` on the host. BMAD returns the stories whose prerequisites are done; stories marked `hitl` or with a plan checkpoint are skipped and reported.
2. For each ready story, up to `--concurrency` at once, it creates a sandbox on branch `story/<ref>`. Inside it:
   - **Build:** `bmad-build-auto` on `ticket <ref>`. It plans, implements with tests, runs its own review and commits locally. It ends with the plan status `built`, or `blocked` with a reason.
   - **Review**, only if the status is `built`: `bmad-code-review` on `main...HEAD`. The agent fixes high and medium findings, runs typecheck, test and build, and commits.
   - **Accept:** `tickets.py mark <ref> done`, committed on the branch.
3. **Ship**, one PR at a time so each merge sees the previous one, from a sandbox that has `gh`:
   - push the branch, then `gh pr create`
   - `gh pr checks --watch` waits for CI
   - `gh pr merge --squash`
   - On a **conflict** or **red CI**, a repair agent gets one attempt: it merges `main` and resolves conflicts, or reads the failing CI log and fixes the cause. Then the merge is retried.
4. The next round starts from the new `main`. Stories that depended on what just merged are now ready.

The loop stops when nothing is ready or after `--max-rounds`. It then prints a report per story: merged, checks-failed, conflict, blocked (with BMAD's reason), or error.

### C. Deploy

- **`.github/workflows/ci.yml`** runs typecheck, test and build on every PR and on `main`. Make it a required check on `main`.
- **`.github/workflows/deploy-dev.yml`** runs after CI passes on `main`. It deploys to the GitHub environment **`dev`**. Its deploy step is a placeholder: replace it with your real deployment.

## Branches and pull requests

| Branch | Created by | Merged when |
|---|---|---|
| `bmad/prd-<initiative>` | Workflow 1 (approval) | you merge the PR |
| `bmad/architecture-<initiative>` | Workflow 2 (approval) | you merge the PR |
| `bmad/backlog-<initiative>` | Workflow 3 | CI passes (automatic) |
| `story/<ref>` | Workflow 3, one per story | CI passes (automatic) |

## When something stops

| Situation | What you see | What to do |
|---|---|---|
| PRD or architecture not approved yet | the gate error names the missing document | merge the PR, `git pull`, run again |
| A story is `blocked` | the report shows BMAD's `blocked_reason` | fix the cause (often a story detail), then `uv run _bmad/method/scripts/tickets.py mark <ref> draft`, and run delivery again |
| An `intent gap` block | a `.patch` saved beside the story's plan | follow BMAD's note in the plan: apply the patch and mark `in-review`, or fix the story and mark `draft` |
| A story needs a person (`hitl`) | reported as skipped | build it interactively (`claude`, then `bmad-build` on that ticket), then run delivery again |
| A PR stays red after the repair attempt | the report shows `checks-failed` with the PR link | fix it on the PR by hand and merge. The next delivery run continues from there |
| You want to see what an agent did | | `.sandcastle/logs/` has one log per run |

## Customising

- **Prompts:** `.sandcastle/prompts/*.md`, one per agent step.
- **Model:** set `SANDCASTLE_MODEL`. To mix models, edit `agent()` in `.sandcastle/lib.mts`.
- **BMAD behaviour:** run `claude` in the repo and use `bmad-customize`. Overrides go to `_bmad/custom/` and apply in every sandbox.
- **Parallelism:** `--concurrency`. More parallel stories means more merge conflicts for the repair agent.
