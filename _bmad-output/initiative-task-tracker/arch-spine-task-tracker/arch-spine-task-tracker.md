---
title: "Task Tracker — Architecture Spine"
template: arch-spine
label: "Architecture Spine"
version: 1.0.0
initiative: initiative-task-tracker
status: draft
created: "2026-12-01"
updated: "2026-12-01"
sources:
  - _bmad-output/initiative-task-tracker/initiative-task-tracker.md
  - _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md
  - docs/brief.example.md
  - README.md
  - package.json
  - tsconfig.json
  - .github/workflows/ci.yml
  - .github/workflows/deploy-dev.yml
---

# Task Tracker — Architecture Spine

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants): PRD OKRs, INV-1..INV-7, what the repo already fixes
- [Coupling radar](#coupling-radar): cross-epic signals from the PRD's saved notes
- [Design paradigm and boundaries](#design-paradigm-and-boundaries): modular monolith, layers, dependency direction
- [Invariants and decisions](#invariants-and-decisions): AD-1..AD-11
- [Consistency conventions](#consistency-conventions): naming, IDs, dates, errors, API shape
- [Stack](#stack): pinned versions
- [Structural seed and operations](#structural-seed-and-operations): deploy, environments, data, directory scaffold, ERD
- [Contract index](#contract-index): cross-epic contracts and their owners
- [Capability map](#capability-map): E01–E03 to modules and ADs
- [Explicitly deferred decisions](#explicitly-deferred-decisions): what waits for epics or open questions
- [Open questions](#open-questions): AQ-1..AQ-5
- [Assumptions](#assumptions): every inference made with no person present

## Context and inherited invariants

**Driving documents.** The [initiative file](../initiative-task-tracker.md) and the [initiative PRD](../prd-task-tracker/prd-task-tracker.md). No parent `arch-enterprise` exists, so no `AD-n` is inherited. This spine is a lean build substrate for one small internal app (internal stakes) shared by three epics.

**Targets every decision must clear.**

| PRD item | Bound this spine must respect |
|---|---|
| Overdue reassign time (OKR-1) | Lead finds overdue high-priority tasks and reassigns one in ≤ 90 s Passable, ≤ 60 s Good, on seeded dev data |
| Adoption (OKR-2) | ≥ 50% Passable / ≥ 80% Good of active work in the app within 2 weeks; measured manually |
| Form effort counter-metric | Creating a task takes about 30 s or less |
| One deployable service (INV-1) | `typecheck`, `test`, `build` scripts exist and pass in `CI / verify`; `deploy-dev.yml` deploys with no manual step |
| Tests with behaviour (INV-2) | Every behaviour ships with automated tests |
| Closed status set (INV-3) | `todo`, `in-progress`, `done` only |
| One overdue rule (INV-4) | One shared definition; list, filter and dashboard never disagree; boundary cases tested in CI |
| Assignees are known users (INV-5) | Empty or a fixed sample user |
| Server-side validation (INV-6) | Server validates every write with the same rules as the form |
| No auth, no secrets (INV-7) | Dev only, not public, no sensitive data |

Shared nouns used here as the PRD defines them: Task, User, Status, Priority, Due date, Overdue (derived), Sample data.

**Brownfield facts ratified from the repository.**

- The repo is the factory scaffold. The root [package.json](../../../package.json) is ESM (`"type": "module"`), has TypeScript 7.0.2, tsx, Zod 4.6.7 and `@types/node` ^26 as **devDependencies**, and has only a `typecheck` script (`tsc --noEmit`, which reads the root tsconfig only).
- The root [tsconfig.json](../../../tsconfig.json) is strict, `module: nodenext`, and includes only `.sandcastle/**/*.mts`. The factory scripts must keep type-checking unchanged.
- [ci.yml](../../../.github/workflows/ci.yml) runs Node 22, `npm ci`, then `typecheck`, `test`, `build` with `--if-present`.
- [deploy-dev.yml](../../../.github/workflows/deploy-dev.yml) runs after green CI on `main`, runs `npm ci` and `npm run build --if-present`, then `npm run deploy:dev` if that script exists. If it does not, the step only echoes a message and exits 0, so today a "successful" deploy deploys nothing. It uses the GitHub `dev` environment for secrets.

## Coupling radar

Swept every "Saved for this epic" note in the PRD's epic map.

| Signal | Source note | Epics coupled | Settled by |
|---|---|---|---|
| Overdue is computed in three places (highlight, filter, count) | E02 "overdue tasks highlighted"; E03 "number of overdue tasks" | E01, E02, E03 | AD-4 |
| Validation rules shared by form and server | E01 "form with validation" | E01 (and any later write path) | AD-3 |
| Fixed sample users as the only assignees | E01 "fixed list of sample users" | E01, E02 (assignee filter) | AD-6 |
| Filters by status and assignee, reached from the dashboard | E02 filters; E03 link-through to the list | E02, E03 | AD-7 |
| No auth / session model | E01 "no authentication" | all | AD-9 (none in v1) |

No shared domain events, queues, caches or audit rail are needed at this size.

## Design paradigm and boundaries

**Paradigm: a modular monolith in one Node process.** One TypeScript codebase. A Fastify server serves both the JSON API under `/api` and the built React single-page app. Inside it, three source modules with a strict dependency direction:

| Module | Owns | May import |
|---|---|---|
| `src/shared` | Domain types, the Status and Priority enums, Zod schemas for task input, the overdue rule, the list-query schema | Nothing from `server` or `client` (Zod only) |
| `src/server` | HTTP routes → service functions → repository (SQLite). The only code that touches the database or the clock | `shared` |
| `src/client` | React pages and components: list, form, dashboard | `shared` (types, schemas, enums); never `server` |

**Core entity ownership.** One store, owned by the server repository layer. Task and User both live in it. No other module reads the database file.

**Auth, tenancy, audit.** None in v1 (INV-7). There is one implicit team, so there is no tenancy. Task rows keep `createdAt` and `updatedAt`; there is no audit log.

**Telemetry hooks.** OKR-1 and OKR-2 are measured by hand (PRD), so no product analytics. The server logs each request in Fastify's built-in structured JSON log and exposes `GET /api/health` for the deploy step. Seed data (AD-8) is what makes the timed OKR-1 walkthrough repeatable.

```mermaid
flowchart TD
    subgraph Browser
        C[src/client — React SPA]
    end
    subgraph "Node process (one service)"
        R[src/server/routes — Fastify /api]
        S[src/server/services]
        P[src/server/repo — SQLite]
        ST[static: built client]
    end
    SH[src/shared — types, Zod schemas, overdue rule]
    DB[(SQLite file in DATA_DIR)]
    C -->|HTTP JSON| R
    R --> S --> P --> DB
    C -.imports.-> SH
    R -.imports.-> SH
    S -.imports.-> SH
```

## Invariants and decisions

### AD-1 — One process serves the API and the SPA
- **Binds:** all
- **Prevents:** a separate front-end deployable, CORS setup, or a second CI/deploy path that INV-1 forbids.
- **Rule:**
  - `npm run build` runs `vite build` (client, to `dist/client`) and `tsc -p tsconfig.server.json` (server and shared, `rootDir: src`, `outDir: dist/server`, so the entry is `dist/server/server/main.js`). Relative imports in server and shared code use `.js` specifiers, as `nodenext` requires.
  - Build output is JavaScript only: nothing at runtime reads non-TS files from `src/`. SQL migrations are therefore TS modules that export SQL strings (AD-5).
  - `npm start` is `node dist/server/server/main.js`: one process that serves `/api/*` and serves `dist/client` for every other path, with fallback to `index.html`.
  - In development, Vite's dev server proxies `/api` to the Fastify server, which runs under tsx.
  - One test builds the service, boots the built entry and gets 200 from `/api/health`, so a broken build cannot pass CI.
- **Why:** this is the only shape that satisfies "one deployable service" (INV-1) with no extra moving parts.

### AD-2 — Module dependency direction
- **Binds:** all
- **Prevents:** client code importing server or database code, and domain rules being copied into components.
- **Rule:** `client → shared` and `server → shared` only. `shared` has no runtime dependencies except Zod and does no I/O. Routes call services, services call the repository, and only the repository runs SQL. Each epic adds files inside these modules; no epic adds a new top-level module without amending this spine.

### AD-3 — Zod schemas in `shared` are the only validation source
- **Binds:** E01, E02, and any later write path
- **Prevents:** the form and the server accepting different inputs (breaks INV-6).
- **Rule:** `src/shared` defines the create-task and update-task schemas once. The server parses every request body and query with them and rejects failures with the error envelope (see Consistency conventions). The client form validates with the same schemas and shows the field messages they produce. No hand-written duplicate rules on either side.
- **Why:** Zod is already a dependency in the repo.

### AD-4 — One overdue function, computed on the server, with a team timezone
- **Binds:** E01, E02, E03
- **Prevents:** the list highlight, overdue filter and dashboard count disagreeing (INV-4), and "today" drifting between browser and server.
- **Rule:**
  - `src/shared` exports one pure function, `isOverdue(task, today)`, where `today` is a `YYYY-MM-DD` string: true when `dueDate` is set, `dueDate < today`, and `status !== 'done'`.
  - "Today" is the calendar date in the configured `TEAM_TIMEZONE` (IANA name, default `UTC` [ASSUMPTION]). The server works it out from an injected clock; domain and service code never call `new Date()` directly.
  - The server adds `overdue: boolean` to every task it returns. The client never recomputes overdue; it renders the flag.
  - The repository and SQL never encode the overdue predicate. Services load candidate rows and apply `isOverdue(task, today)` for the flag, the `overdue=true` filter (E02) and the overdue count (E03). The dashboard's status and overdue counts come from the same task-query service as the list (AD-7). At the expected scale, filtering in memory is cheap (AQ-4).
  - Shared tests cover: due yesterday and not done (overdue), due today (not overdue), past due but `done` (not overdue), no due date (not overdue), and a date that differs between UTC and the team timezone.
- **Why:** this settles PRD OQ-3 at architecture level. The default timezone value is an open question (AQ-2).

### AD-5 — SQLite file store behind a repository layer
- **Binds:** all
- **Prevents:** epics choosing different stores or ORMs, and tasks lost on redeploy (PRD OQ-2).
- **Rule:** persistence is one SQLite database file at `${DATA_DIR}/tasks.db`, accessed through `better-sqlite3`, only from `src/server/repo`. Schema changes are ordered, forward-only migrations in `src/server/migrations/` (`NNN-description.ts`, each exporting its SQL as a string, see AD-1), applied at startup and recorded in a `schema_migrations` table. Tests run against an in-memory database (`:memory:`) with the same migrations. No ORM.
- **Why:** a single file DB needs no managed service, which suits a small internal app with a few users. Writes are synchronous and fast, so it easily clears the OKR-1 bound. It survives a redeploy only if `DATA_DIR` sits on persistent storage (AQ-1). Considered and rejected: in-memory with seed (loses real work, which breaks OKR-2), a managed Postgres (cost and setup out of proportion), Node's built-in `node:sqlite` (still experimental on Node 22 [ASSUMPTION: from memory, not re-verified]).

### AD-6 — Users are a seeded table; assignee is a foreign key
- **Binds:** E01, E02
- **Prevents:** free-text assignees (INV-5) and the client keeping its own copy of the user list.
- **Rule:** the sample users are defined once as a constant in `src/server/seed/users.ts`, with stable slug IDs (for example `u-lena`). On startup the server upserts them into a `users` table. `tasks.assignee_id` is nullable and references `users.id`. The API exposes `GET /api/users`; the client gets users only from there. The create and update schemas accept `assigneeId: string | null`. The server checks that the ID exists, and an unknown ID returns `VALIDATION_FAILED` with `fields.assigneeId`.
- **Why:** OQ-8 (how many users, which names) can change without a schema change.

### AD-7 — The list query is a URL contract evaluated on the server
- **Binds:** E02, E03
- **Prevents:** the dashboard linking to list filters the list does not understand, and filtering logic existing twice.
- **Rule:** `src/shared` defines one list-query schema. Its cross-epic filter parameters are fixed here: `status` (repeatable), `assignee` (user ID or `none`), `priority` (repeatable) and `overdue` (`true`). The list page at `/tasks` keeps its state in the URL query string using exactly these names, and E03 builds its links from the same schema. `GET /api/tasks` accepts the same parameters, and the server filters and sorts in the task-query service (AD-4). An invalid parameter returns `VALIDATION_FAILED`. Search and sort parameters (for example `q`, `sort`, `dir`) are E02's to define in the same schema.
- **Why:** one filter implementation, and every list state can be linked (needed for UJ-1, dashboard to filtered list in one click).

### AD-8 — Seed data is code, idempotent and dev-only
- **Binds:** E01 (owner), E02, E03 (consumers in tests and walkthroughs)
- **Prevents:** each epic inventing its own fixtures, and reseeding wiping real work.
- **Rule:**
  - On startup, after migrations, the server upserts users (AD-6) and inserts the sample tasks from `src/server/seed/` only when the `tasks` table is empty. That is how a fresh dev deploy gets its data, with no separate seed step.
  - Seed tasks cover every status, every priority, overdue boundary cases and unassigned tasks, with due dates relative to "today" (AD-4).
  - `npm run seed -- --reset` wipes and reseeds tasks only when `ALLOW_SEED_RESET=true`. This is for local use and for the OKR-1 walkthrough, which runs on freshly seeded data because relative dates go stale after a day. It is never set where real work lives (PRD OQ-9).
  - Tests build their own fixtures with the same helpers and never depend on the dev database.

### AD-9 — No auth layer in v1, and no hidden one
- **Binds:** all
- **Prevents:** an epic adding partial auth, cookies or a "current user" that later auth must undo.
- **Rule:** there is no login, session or current-user concept in v1. Any "who am I" UI is out of scope. Routes stay grouped under `/api` so one auth hook can wrap them later. INV-7 exposure is enforced at the deploy target (AQ-1), not in the app.

### AD-10 — Scripts and test layout CI depends on
- **Binds:** all
- **Prevents:** a green CI that skipped tests (INV-1, INV-2), and app config breaking the factory's own type-check.
- **Rule:**
  - The app lives in the existing root `package.json`. E01's first story adds the `test`, `build`, `start`, `seed` and `dev` scripts, plus at least one real test, before any other story merges. `deploy:dev` belongs to a separate E01 deploy story that is gated on AQ-1 and AQ-3 (see Structural seed and operations).
  - Runtime packages (Fastify, @fastify/static, better-sqlite3, Zod, React) go in `dependencies`; build and test tools stay in `devDependencies`. Add `"engines": { "node": ">=22.12" }`.
  - Two app tsconfigs: `tsconfig.server.json` (`src/server` and `src/shared`, Node types, emits per AD-1) and `tsconfig.client.json` (`src/client` and `src/shared`, DOM and JSX, no Node types, `noEmit`; Vite does the client build). The root `tsconfig.json` stays unchanged for the factory scripts.
  - The `typecheck` script becomes `tsc --noEmit && tsc -p tsconfig.server.json --noEmit && tsc -p tsconfig.client.json`, so CI checks all three.
  - `test` runs Vitest once (`vitest run`) over `src/**/*.test.ts(x)`, with test files next to the code they test. Server tests use Fastify's `inject` against an in-memory DB. Client tests use jsdom and Testing Library.
  - `test` must fail when no test files are found.

### AD-11 — Client page paths
- **Binds:** E01, E02, E03
- **Prevents:** E01 building the form as un-routed modal state while E02 and E03 link to page URLs that do not exist.
- **Rule:** the client has these routes: `/` redirects to `/tasks`; `/tasks` is the list (E02); `/tasks/new` and `/tasks/:id` are the create and edit form (E01); `/dashboard` is the dashboard (E03). E01 picks the client router and owns these paths. The list reaches the edit form with one click on a row, which leads to `/tasks/:id`.
- **Why:** UJ-1 needs dashboard → filtered list → edit form, one step each, across three epics.

## Consistency conventions

| Concern | Convention |
|---|---|
| Files | `kebab-case.ts`; React components `PascalCase.tsx`; tests `*.test.ts(x)` beside the source |
| Types and enums | `Task`, `User`, `TaskStatus`, `TaskPriority` exported from `src/shared`; enum values as string unions: `'todo' \| 'in-progress' \| 'done'`, `'low' \| 'medium' \| 'high'` |
| JSON fields | `camelCase` in the API and the client; `snake_case` columns in SQL; the repository maps between them |
| IDs | Tasks: UUID v4 strings from `crypto.randomUUID()`. Users: stable slugs (AD-6) |
| Dates | `dueDate` is a calendar date `YYYY-MM-DD` with no time or zone, stored as `TEXT`. `createdAt` and `updatedAt` are ISO 8601 UTC timestamps |
| API shape | REST under `/api`: `GET/POST /api/tasks`, `GET/PATCH /api/tasks/:id`, `GET /api/users`, `GET /api/dashboard`, `GET /api/health`. JSON bodies only. Lists return `{ items: [...] }` |
| Errors | Non-2xx responses return `{ error: { code, message, fields? } }`. `fields` maps a field name to a message for 400 validation errors. Codes: `VALIDATION_FAILED` (400, also for bad query parameters and unknown assignee IDs), `NOT_FOUND` (404), `INTERNAL` (500) |
| Updates | `PATCH` with a partial body; last write wins [ASSUMPTION: no edit conflicts worth guarding against at this team size] |
| Mutation | Only service functions change data; every write runs inside one SQLite transaction and sets `updatedAt` |
| Config | Environment variables only, read once in `src/server/config.ts`: `PORT` (default `3000`), `DATA_DIR` (default `./data`), `TEAM_TIMEZONE` (default `UTC`), `LOG_LEVEL`. No secrets exist in v1 |
| Logging | Fastify's built-in JSON logger; no `console.log` in server code; never log task descriptions |
| Client data access | One small typed `fetch` wrapper in `src/client/api.ts`; no global state library. Pages re-fetch after a write |
| Styling | Plain CSS modules [ASSUMPTION]; no component library is required |

## Stack

Versions checked against the npm registry on 2026-12-01 (`npm view <pkg> version`). Node and npm checked on the sandbox.

| Name | Version | Note |
|---|---|---|
| Node.js | 22 LTS (sandbox 22.23.5) | Already pinned by `ci.yml` and `deploy-dev.yml`. Node 22 leaves LTS support in April 2027 [ASSUMPTION: from memory]; move to Node 24 then |
| TypeScript | 7.0.2 | Already in the repo |
| Fastify | 5.12.8 | HTTP server and logger |
| @fastify/static | 11.0.0 | Serves `dist/client` |
| better-sqlite3 | 13.2.0 | SQLite driver (AD-5) |
| Zod | 4.6.7 | Already in the repo (AD-3) |
| React / react-dom | 19.3.1 | Client UI |
| Vite | 8.4.0 | Client build and dev server |
| @vitejs/plugin-react | 6.3.0 | |
| Vitest | 5.1.2 | All tests (AD-10) |
| @testing-library/react | 16.3.3 | Client component tests |
| jsdom | 31.0.1 | Client test environment |
| tsx | 4.23.15 | Already in the repo; runs the server in `dev` |

Pin exact versions in `package.json` when E01 adds them. Anything not listed here (for example a router) is the E01 or E02 builder's choice. It must be small and justified in the story plan.

## Structural seed and operations

**Deployment and environments.**

| Environment | Runs where | Data |
|---|---|---|
| Local | `npm run dev` (Vite and tsx watch) | `./data/tasks.db`, seeded |
| CI | GitHub Actions `CI / verify` | In-memory DB per test |
| Dev | Target undecided (AQ-1). The artifact is the output of `npm run build` started with `npm start` [ASSUMPTION: a container image built from a root `Dockerfile` if the target needs one] | `DATA_DIR` on persistent storage, seeded once |

There is no staging or production in v1 (INV-7).

**Deploy contract.**
- A dedicated E01 deploy story adds the `deploy:dev` script. It ships the service to the dev target using credentials from the GitHub `dev` environment, and the target installs its own runtime dependencies (`npm ci --omit=dev` on the host or in the image). It never copies `node_modules` from the CI runner, because better-sqlite3 is a native module.
- The deploy is done when `GET /api/health` on dev returns 200.
- The same story removes the silent-skip branch and `--if-present` from `deploy-dev.yml`, so a missing script or a failed deploy turns the run red.
- That story is blocked until AQ-1 and AQ-3 are answered. Until it merges, the deploy clause of INV-1 is **knowingly unmet**: CI is green but nothing is deployed. Other E01 stories do not wait for it.

**Operational envelope.**

- **Scale:** one team (assumed fewer than 20 users and fewer than 5,000 tasks [ASSUMPTION]). One instance; no horizontal scaling. SQLite in WAL mode.
- **Performance:** list and dashboard API calls under 200 ms on seed-sized data [ASSUMPTION]. This sits far inside the OKR-1 budget of 60–90 s, which is dominated by human steps.
- **Backups:** none in v1 beyond the persistent volume [ASSUMPTION]. Revisit if OKR-2 makes the dev instance hold real work (PRD OQ-9).
- **Cost:** no metered dependencies (no LLM, no paid APIs). Hosting cost is whatever the dev target costs (AQ-1).
- **Pre-ship gate:** `CI / verify` green (typecheck, test, build) is the only gate. Overdue boundary tests (AD-4) are mandatory in it.

**Directory scaffold** (existing factory files stay where they are):

```text
src/
  shared/        types, enums, Zod schemas, overdue rule, list-query schema
  server/
    routes/      Fastify route plugins (tasks, users, dashboard, health)
    services/    business logic; the clock is injected here
    repo/        SQLite access only
    migrations/  NNN-description.ts (exports SQL strings)
    seed/        sample users and tasks
    config.ts
    main.ts      entry point for npm start
  client/
    pages/       TaskList, TaskForm, Dashboard
    components/
    api.ts
    main.tsx
index.html       Vite entry
vite.config.ts
tsconfig.server.json
tsconfig.client.json
data/            local SQLite (git-ignored)
```

**Core entities.**

```mermaid
erDiagram
    USERS ||--o{ TASKS : "assigned to (optional)"
    USERS {
        text id PK
        text name
    }
    TASKS {
        text id PK
        text title
        text description
        text status
        text priority
        text due_date
        text assignee_id FK
        text created_at
        text updated_at
    }
```

Column types, constraints and indexes are for E01 to finalize. `overdue` is never stored (INV-4).

## Contract index

These contracts are shared across epics. They are code in `src/shared`, not separate schema files, so the canonical path is the module, and the owning epic creates the file.

| Contract | Status | Owning epic | Canonical path |
|---|---|---|---|
| Task and User types, Status and Priority enums | Planned | E01 | `src/shared` |
| Task create and update schemas (AD-3) | Planned | E01 | `src/shared` |
| Overdue rule `isOverdue` (AD-4) | Planned | E01 (used by E02, E03) | `src/shared` |
| List query schema and URL parameters (AD-7) | Planned | E02 (used by E03) | `src/shared` |
| Tasks, users and health API routes | Planned | E01 (E02 extends `GET /api/tasks` with query support) | `src/server/routes` |
| Dashboard counts API | Planned | E03 | `src/server/routes` |
| Error envelope | Planned | E01 | `src/server` (see Consistency conventions) |

[ASSUMPTION: the overdue rule lands in E01 even though E02 first displays it, because E01 owns the Task model and tests it first.]

## Capability map

| Epic | Delivers | Lives in | Governing decisions |
|---|---|---|---|
| E01 — Task records | Service skeleton, scripts, migrations, users and seed, client router, create/edit form, tasks API, overdue rule, deploy to dev (separate story, gated on AQ-1) | `src/shared`, `src/server/*`, `src/client/pages/TaskForm`, root config files, `deploy-dev.yml` | AD-1, AD-2, AD-3, AD-4, AD-5, AD-6, AD-8, AD-9, AD-10, AD-11 |
| E02 — Task list | List page with sort, search, filters, overdue highlight; server-side query | `src/shared` (list query), `src/server/services`, `src/client/pages/TaskList` | AD-2, AD-4, AD-7, AD-11 |
| E03 — Dashboard | Counts by status and overdue; links into the list | `src/server/routes` (dashboard), `src/client/pages/Dashboard` | AD-4, AD-7, AD-11 |

If E03 is deferred (PRD OQ-6), nothing in E01 or E02 changes.

## Explicitly deferred decisions

| Deferred | Owner | Revisit when |
|---|---|---|
| Exact table columns, constraints and indexes; title and description length limits | E01 (`arch-epic` or story plan) | E01 refinement |
| Which client routing library (the paths are fixed by AD-11) | E01 | First client story |
| Search beyond case-insensitive substring (full-text search) | E02 | Search is too slow or too weak on real data |
| Dashboard response shape and whether counts respect list filters | E03 | E03 refinement |
| Delete or archive (PRD OQ-4) | Product owner, then E01 | OQ-4 answered "yes": add a migration and a route; no AD change |
| `blocked` status or flag (PRD OQ-1) | Product owner | OQ-1 answered. A new status amends INV-3 and the shared enum; a flag is an extra column plus a list-query parameter (AD-7 amendment) |
| Authentication | Future initiative | The app leaves dev or holds sensitive data (AD-9) |
| Backups and restore | Repository owner | Dev becomes the team's working instance (PRD OQ-9) |
| End-to-end browser tests (for example Playwright) | E02 | The OKR-1 walkthrough needs automating, or UI regressions slip through unit tests |
| Optimistic concurrency on edits | E01 | Leads report overwritten edits |

## Open questions

- **AQ-1 — Dev target and persistent storage:** where does dev run, does it give a persistent volume for `DATA_DIR`, and is it reachable only inside the company network (PRD OQ-5, INV-7)? Answered by the repository owner, needed by E01's deploy story.
- **AQ-2 — Team timezone value:** which IANA timezone defines "today" for overdue (AD-4 defaults to `UTC`)? Answered by the product owner, needed before E02 ships the highlight.
- **AQ-3 — Container or plain Node deploy:** does the dev target need a container image, or can it run `npm start` directly? Answered by the repository owner together with AQ-1, needed by E01.
- **AQ-4 — Scale assumption:** is fewer than 20 users and 5,000 tasks right? If it is much larger, revisit AD-5 and server-side search. Answered by the team lead, before E02.
- **AQ-5 — Backups for real work:** if dev becomes the working instance (PRD OQ-9), what loss is acceptable, and is a nightly copy of the database file enough? Answered by the product owner with the repository owner, before OKR-2 is read.

## Assumptions

Made headless, with no person present. Each needs confirming in review.

- **AD-4:** `TEAM_TIMEZONE` defaults to `UTC` until AQ-2 is answered.
- **AD-5:** `node:sqlite` is still experimental on Node 22. This is from memory and was not re-verified.
- **AD-5 / Structural seed:** the dev target can give the service a persistent volume (AQ-1). If not, AD-5 must be revisited (for example a managed database).
- **Structural seed:** a container image from a root `Dockerfile`, if the dev target needs one (AQ-3).
- **Stack:** Node 22 support ends in April 2027 (from memory). The app type-checks against `@types/node` ^26, which is already in the repo, so it can use Node APIs newer than the Node 22 runtime. Builders should avoid them.
- **Operational envelope:** scale under 20 users and 5,000 tasks; API calls under 200 ms on seed-sized data; no backups in v1.
- **Consistency conventions:** last write wins on edits; plain CSS modules for styling.
- **Contract index:** the overdue rule is built in E01 rather than E02.
- **Inherited from the PRD, unchanged:** Priority values `low`, `medium`, `high`; optional due date; unassigned tasks allowed; status may move between any two values.
