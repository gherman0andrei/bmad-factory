---
title: "Task Tracker — Initiative PRD"
template: prd
label: "Initiative PRD"
version: 1.4.0
initiative: initiative-task-tracker
status: draft
created: "2026-12-01"
updated: "2026-12-01"
sources:
  - docs/brief.example.md
  - _bmad-output/initiative-task-tracker/initiative-task-tracker.md
  - README.md
  - docs/WORKFLOW.md
  - .github/workflows/ci.yml
  - .github/workflows/deploy-dev.yml
  - package.json
  - tsconfig.json
---

# Task Tracker — Initiative PRD

## Table of Contents

- [Problem and users](#problem-and-users): who has the problem, who it serves
- [OKRs](#okrs): what the delivery must prove, with Passable / Good / Excellent bands
- [Scope and non-goals](#scope-and-non-goals): in now, later, never
- [Invariants](#invariants): rules every epic inherits (INV-1..)
- [Shared nouns and seams](#shared-nouns-and-seams): Task, User, Status, Priority; CI and dev deploy
- [Journeys](#journeys): UJ-1..UJ-3
- [Epic map](#epic-map): E01 Task records, E02 Task list, E03 Dashboard
- [Deferred decisions and risks](#deferred-decisions-and-risks): open questions (OQ-1..OQ-9), risks
- [Assumptions](#assumptions): every inference made without a person present

## Problem and users

**Reader and inputs.** This PRD is for the architect, the product owner who slices the backlog, and the build agents. It builds on the project brief ([docs/brief.example.md](../../../docs/brief.example.md), mirrored in the [initiative file](../initiative-task-tracker.md)) and on the current repository. The repository is a BMAD + Sandcastle factory scaffold with no application code yet, so this is a **new product**. The only existing parts it must respect are the CI and dev-deploy pipelines.

**Problem.** The team tracks work in spreadsheets and chat threads. Nobody can see at a glance what is assigned, what is late, or who is overloaded. **Team leads** have it worst. They have to piece together overdue and blocked work from several places before they can rebalance it, so late work is found late and reassignment is slow. [ASSUMPTION: the cost is lost lead time and missed due dates rather than a measured figure; no baseline was supplied.]

**What this is.** A small internal web app where a team creates tasks, assigns them to people, and tracks progress, with a list for finding work and a dashboard for spotting trouble.

**Who it serves.**

| User | Job |
|---|---|
| Team member | Add tasks and keep the status of their own tasks current |
| Team lead | Assign work, spot overdue or blocked tasks, and reassign them |

**Non-users.** People outside the team, and other teams or projects (multiple projects are out of scope).

## OKRs

**Objective 1 — Leads can see and act on late work at once.** Replace spreadsheet-and-chat archaeology with one place that shows what is late and lets a lead move it.

| ID | Key result | Today | Passable | Good | Excellent | How measured, when read | Epics |
|---|---|---|---|---|---|---|---|
| **OKR-1 — Overdue reassign time** | Time for a team lead to find overdue high-priority tasks and reassign one | Unknown: spreadsheets and chat, no baseline [ASSUMPTION] | ≤ 90 s | ≤ 60 s (brief's success line) | ≤ 20 s | Timed scripted walkthrough by a team lead on the dev environment, seeded with sample data, read at the end of the delivery [ASSUMPTION: no product analytics in v1] | E02, E01 |

**Objective 2 — The team uses it instead of the spreadsheet.**

| ID | Key result | Today | Passable | Good | Excellent | How measured, when read | Epics |
|---|---|---|---|---|---|---|---|
| **OKR-2 — Adoption** | Share of the team's active work tracked in the app rather than the spreadsheet | 0% | ≥ 50% of active tasks within 2 weeks of dev release | ≥ 80% within 2 weeks, spreadsheet retired | 100%, with chat threads linking to tasks | Lead's count of spreadsheet rows vs app tasks, read 2 weeks after release [ASSUMPTION: manual count; v1 has no telemetry] | E01, E02, E03 |

Correctness of the overdue count is a pass/fail rule, not a graded result, so it lives in INV-4.

All bands are **[ASSUMPTION: proposed by the PM, not yet reacted to by a person]**.

**Counter-metrics.**

- **Quality gate.** Every merged story passes `CI / verify` (typecheck, tests, build). This keeps OKR-1 and OKR-2 honest, so speed is not bought with untested behaviour (brief: tests for every new behaviour).
- **Data entry burden.** Creating a task through the form takes no more than about 30 s for a member, timed in the same walkthrough as OKR-1. This keeps OKR-2 honest by stopping heavy validation from pushing people back to the spreadsheet. [ASSUMPTION]

## Scope and non-goals

**In now**

- Tasks with title, description, status (`todo`, `in-progress`, `done`), priority, due date and assignee.
- Create and edit tasks through a validated form, including changing the assignee.
- Task list with sorting, search, filters by status and assignee, and overdue tasks highlighted.
- Dashboard with counts by status and the overdue count.
- A fixed list of sample users, with no authentication.
- One deployable TypeScript service, front end and back end together, shipped to dev from CI.

**Later (and what would bring it in)**

- Authentication and real user accounts: the app leaves dev or holds anything sensitive.
- A `blocked` status or flag: leads confirm they need to filter blocked work separately (see OQ-1).
- Workload-per-person view ("who is overloaded"): OKR-1 is met and leads still rebalance by hand.
- Delete or archive of tasks: sample data cleanup becomes a pain (see OQ-4).
- Import from the existing spreadsheet: adoption (OKR-2) stalls on re-entry effort.

**Never (for this product)**

- Comments, attachments, notifications, multiple projects (brief: out of scope).
- A general project-management suite: no sprints, boards, time tracking or dependencies between tasks.

**Weighing the map.** Three epics on a small internal app is a modest first release. The candidate to defer, if the date is tight, is **E03 Dashboard**, because the list with overdue highlighting (E02) already serves OKR-1. Headless, nothing is cut. Whether to ship E03 in the first release is recorded as OQ-6.

## Invariants

- **INV-1 — One deployable service:** The app builds, tests and runs as one TypeScript service. `typecheck`, `test` and `build` npm scripts exist and pass in `CI / verify` (CI runs them with `--if-present`, so a missing script would pass silently and counts as a failure here), and `deploy-dev.yml` deploys it with no manual step.
- **INV-2 — Tests with behaviour:** Every new behaviour merges with automated tests covering it. No story is accepted on manual checks alone.
- **INV-3 — Closed status set:** A task's status is always exactly one of `todo`, `in-progress`, `done`. No epic adds a status without changing this PRD (see OQ-1).
- **INV-4 — One overdue rule:** "Overdue" means due date before today and status not `done`; a task with no due date is never overdue. The list highlight, filters and dashboard count compute it from one shared definition, never disagree, and CI tests the boundary cases (due today, `done` but past due, no due date).
- **INV-5 — Assignees are known users:** A task's assignee is either empty or one of the fixed sample users. No free-text assignees. [ASSUMPTION: unassigned is allowed]
- **INV-6 — Server-side validation:** Every task write is validated on the server against the same rules the form shows. The client is never the only guard.
- **INV-7 — No auth, no secrets in data:** v1 has no authentication and is reachable only in the dev environment. No real personal or sensitive data goes into it. [ASSUMPTION: dev is not publicly exposed; see OQ-5]

## Shared nouns and seams

| Noun | What it is | Major states | Record held by |
|---|---|---|---|
| **Task** | A unit of work with title, description, status, priority, due date and assignee | `todo` → `in-progress` → `done`, and back (any to any) [ASSUMPTION] | The service's own store (OQ-2) |
| **User** | One of the fixed sample people a task can be assigned to | Fixed list, no lifecycle | Seed data in the service |
| **Status** | Task progress, a closed set (INV-3) | `todo`, `in-progress`, `done` | Task |
| **Priority** | Task urgency | [ASSUMPTION: `low`, `medium`, `high`] | Task |
| **Due date** | Calendar date the task should be finished by | Optional [ASSUMPTION] | Task |
| **Overdue** | A derived flag, never stored (INV-4) | true / false | Computed from Task |
| **Sample data** | Seed tasks and users for dev and for timed walkthroughs (OKR-1) | n/a | The service's seed |

```mermaid
erDiagram
    USER ||--o{ TASK : "assigned to"
    TASK {
        string title
        string description
        enum status
        enum priority
        date dueDate
        bool overdue "derived"
    }
    USER {
        string id
        string name
    }
```

```mermaid
stateDiagram-v2
    [*] --> todo
    todo --> in_progress
    todo --> done
    in_progress --> done
    in_progress --> todo
    done --> in_progress
    done --> todo
```

**Seams.** The only systems outside the app are the factory's pipelines.

| System | What crosses | Owner of the other side |
|---|---|---|
| GitHub Actions `CI / verify` ([ci.yml](../../../.github/workflows/ci.yml)) | npm `typecheck`, `test`, `build` scripts must exist and pass. Today only `typecheck` exists, and CI skips missing scripts (INV-1) | Repository owner |
| Dev deploy ([deploy-dev.yml](../../../.github/workflows/deploy-dev.yml)) | A `deploy:dev` script or a replaced deploy step, plus build artefact | Repository owner. The deploy target is undecided (OQ-5) |
| Browser | The web UI | Team members and leads |

```mermaid
flowchart LR
    PR[Story PR] --> CI[CI / verify: typecheck, test, build]
    CI -->|green on main| DEP[deploy-dev.yml]
    DEP --> DEV[(Dev environment: Task Tracker service)]
    DEV --> B[Browser: members and leads]
```

## Journeys

**UJ-1 — Lead reassigns overdue high-priority work.** Lena, a team lead, starts at the dashboard and finishes with an overdue task reassigned, in under a minute (OKR-1).

```mermaid
flowchart LR
    A[Dashboard: sees overdue count] -->|E03| B[Task list filtered to overdue, high priority]
    B -->|E02| C[Opens task]
    C -->|E01| D[Changes assignee, saves]
    D -->|E01| E[List shows new assignee]
```

If E03 is deferred (OQ-6), UJ-1 starts at the task list filtered to overdue, high priority. OKR-1 still holds, because it depends only on E02 and E01.

**UJ-2 — Member adds and progresses own work.** Sam, a team member, starts with new work in mind. Sam creates a task with title, priority and due date (E01), finds it in the list filtered by assignee (E02), and moves it from `todo` through `in-progress` to `done` (E01).

**UJ-3 — Lead checks the team's state.** Lena opens the dashboard to read counts by status and overdue (E03), then searches the list for a specific task (E02).

[ASSUMPTION: names and journeys are inferred from the brief's two roles; no person narrated them.]

## Epic map

### E01 — Task records

The service skeleton and everything needed to create and edit a task. It delivers the Task and User model, sample users and seed data, a validated create/edit form (including reassigning), and server-side persistence, running as one deployable service through CI to dev. It is done when a member can create a task and a lead can change its assignee on the dev environment, with tests in CI. It moves OKR-1 and OKR-2 and needs nothing from other epics.

Saved for this epic:
- "Create and edit tasks in a form with validation." (brief)
- "No authentication in the first version: use a fixed list of sample users." (brief)

### E02 — Task list

The finding surface. It delivers a list of all tasks with sorting, search, filters by status and assignee, and overdue highlighting per INV-4. It is done when a lead can filter to overdue high-priority tasks on seeded data and reach the edit form in one step. It moves OKR-1 and OKR-2 and needs the Task model and edit form from E01.

Saved for this epic:
- "A task list with sorting, search, and filters by status and assignee; overdue tasks highlighted." (brief)

### E03 — Dashboard

The at-a-glance view. It delivers counts of tasks by status and the number of overdue tasks, linking through to the matching list view. It is done when the dashboard counts match the list for the seed set, including overdue boundary cases. It moves OKR-2 and needs the Task model (E01) and the shared overdue rule (INV-4). It also needs the list (E02) for the link-through.

Saved for this epic:
- "A dashboard with counts by status and the number of overdue tasks." (brief)

**First epic: E01.** Every other epic needs its model, and it proves the one-service CI-to-dev path (INV-1) early. **Least certain: E03.** It is the deferral candidate (OQ-6), and its value depends on whether "blocked" becomes a status (OQ-1).

## Deferred decisions and risks

| ID | Decision or question | Settled by | Needed by |
|---|---|---|---|
| **OQ-1 — Blocked tasks** | The brief says leads "spot overdue or blocked tasks", but the status set has no `blocked`. Add a status, add a flag, or drop "blocked" from v1? | Product owner of the brief | Before E01 refinement |
| **OQ-2 — Persistence** | What store holds tasks (embedded file DB, managed DB, in-memory with seed)? Must survive a redeploy? | Architect (arch-spine) | Before E01 build |
| **OQ-3 — "Today" for overdue** | Which timezone defines "today" for INV-4: server, browser, or a team setting? | Architect, then product owner | Before E02 build |
| **OQ-4 — Delete or archive** | Can tasks be deleted or archived in v1? | Product owner | E01 refinement |
| **OQ-5 — Dev deploy target and exposure** | Where does dev run, and is it reachable only inside the company network (INV-7)? | Repository owner | Before first deploy (E01) |
| **OQ-6 — Ship E03 in release 1?** | Keep the dashboard in the first release or defer it behind E01 and E02? | Product owner | Backlog slicing |
| **OQ-7 — OKR bands and adoption measure** | Confirm the proposed bands for OKR-1 and OKR-2 and who runs the timed walkthrough and adoption count | Team lead / product owner | Before delivery starts |
| **OQ-8 — Sample users** | How many sample users, and real team names or fictional ones? | Product owner | E01 refinement |
| **OQ-9 — Is dev where the team works?** | OKR-2 has the team tracking real work in the app, but v1 runs only in dev with no auth (INV-7). Is the dev environment acceptable as the team's working instance, or does adoption wait for a hosted environment with auth? | Product owner with repository owner | Before OKR-2 is read |

**Risks to the whole**

| Risk | Response |
|---|---|
| "Overdue" computed differently in list and dashboard | INV-4: one shared definition, tested in CI |
| No auth means anyone with the URL can edit | INV-7: dev-only and non-sensitive data; auth is in "Later" |
| Placeholder deploy step means "deployed to dev" is not actually true | OQ-5 resolved in E01; INV-1 requires a working deploy |
| CI skips missing `test`/`build` scripts, so a green check can hide absent tests | INV-1 and INV-2: E01 adds both scripts and the first test before any other story merges |
| Spreadsheet stays in use (OKR-2 misses) | Counter-metric on form effort; spreadsheet import held in "Later" |

## Assumptions

Made headless, with no person present. Each needs confirming in review.

- **Problem and users:** The cost of the problem is lost lead time, with no measured baseline.
- **OKR-1 and OKR-2:** All bands were proposed by the PM. Measurement is manual: a timed walkthrough and a spreadsheet-vs-app count, because v1 has no analytics.
- **OKR counter-metric:** The ~30 s form-entry ceiling.
- **INV-5:** A task may be unassigned.
- **INV-7:** The dev environment is not publicly exposed, and the team's task titles and descriptions are not sensitive enough to rule out using it for real work (OQ-9).
- **Shared nouns:** Priority values are `low`, `medium`, `high`. Due date is optional. Status can move between any two values. A task with no due date is never overdue (INV-4).
- **Journeys:** The named people (Lena, Sam) and their flows are inferred from the brief's roles.
- **Scope:** "Blocked" is treated as an open question (OQ-1), not a status. Workload view, delete/archive and spreadsheet import are held in "Later".
- **Epic map:** The three-epic split, with E01 also carrying the service skeleton and CI-to-dev path.
