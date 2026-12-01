---
type: epic
title: "Task records"
parent: initiative-task-tracker
covers: [R1]
sources:
  - _bmad-output/initiative-task-tracker/initiative-task-tracker.md
  - _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md
companions:
  - _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md
after: []
refined: true
risk: high
---

# Task records

## Description

The service skeleton and everything needed to create and edit a task (PRD E01): the shared Task and User model and overdue rule, SQLite persistence with sample users and seed data, a validated create and edit form including reassigning, and the CI-to-dev path for one deployable service. Every other epic builds on its model, API and routes.

## Outcome

A member creates a task and a lead changes its assignee on the dev environment, and every change is guarded by tests in `CI / verify`.

## Requirements

- R1 (parent R1; PRD INV-1, INV-2; arch AD-1, AD-10): The app builds, tests and starts as one service; `typecheck`, `test` and `build` scripts exist, CI fails when a test fails, when no tests exist, or when the built service cannot boot and answer `GET /api/health`.
- R2 (parent R1; PRD Shared nouns, INV-3, INV-5; arch AD-3, AD-6): A task has a title, description, status (`todo`, `in-progress`, `done`), priority (`low`, `medium`, `high`), optional due date and optional assignee from the fixed sample users, with one set of create and update rules shared by form and server.
- R3 (parent R1; PRD INV-4; arch AD-4): One shared overdue rule decides overdue against "today" in the team timezone; every task the API returns carries an `overdue` flag, and the boundary cases are tested in CI.
- R4 (parent R1; PRD Sample data; arch AD-5, AD-6, AD-8): Tasks and sample users persist across restarts; a fresh instance loads sample users and seed tasks covering every status, every priority, the overdue boundary cases and unassigned tasks; a reset reseeds only when explicitly allowed.
- R5 (parent R1; PRD brief "form with validation", INV-6; arch AD-3, AD-11): A member creates a task through a form at `/tasks/new`; invalid input is refused by the server with the same rules the form shows, and the form shows each field's message.
- R6 (parent R1; PRD UJ-1, UJ-2; arch AD-6, AD-11): A user opens a task at `/tasks/:id`, changes any field — status between any two values, assignee to another sample user or to none — saves, and sees the saved values.
- R7 (parent R1; PRD INV-1, OQ-5; arch Structural seed and operations, AQ-1, AQ-3): A green `main` deploys the service to dev with no manual step, `GET /api/health` on dev returns 200, data survives a redeploy, and a missing script or failed deploy turns the run red.

## Constraints

- Inherits C1–C7 from the [initiative](../../initiative-task-tracker.md) (INV-1..INV-7).
- AD-2: `client → shared` and `server → shared` only; only the repository runs SQL; only services change data, each write in one transaction setting `updatedAt`.
- AD-10: the `test`, `build`, `start`, `seed` and `dev` scripts plus a real test land in the first story, before any other story merges; the root `tsconfig.json` stays unchanged.
- AD-9: no login, session or current-user concept.
- Consistency conventions: error envelope `{ error: { code, message, fields? } }` with `VALIDATION_FAILED`, `NOT_FOUND`, `INTERNAL`; `dueDate` as `YYYY-MM-DD`; UUID task ids; camelCase JSON, snake_case SQL.

## Done when

- A member creates a task and a lead changes its assignee on the dev environment (PRD E01 done line), shown by `GET /api/health` returning 200 there after a green `main`.
- `CI / verify` runs real `typecheck`, `test` and `build` scripts, fails with no tests, and includes the built-service health test and the overdue boundary tests.
- Every R1–R7 behaviour is covered by automated tests (INV-2).
- Moves OKR-1 (≤ 90 s Passable, ≤ 60 s Good) and OKR-2 (≥ 50% Passable, ≥ 80% Good); both are read at initiative level by a person (see initiative Done when and OQ-7).
- Counter-metric input: creating a task through the form takes about 30 s or less in the end-of-delivery walkthrough.

## Boundaries

- Belongs to E02: the list page at `/tasks`, its filters, search, sort and overdue highlight, and the list-query schema (AD-7).
- Belongs to E03: the dashboard page at `/dashboard` and `GET /api/dashboard`.
- Out: delete or archive (OQ-4), a `blocked` status (OQ-1), auth (AD-9), optimistic concurrency (last write wins).

## References

- parent — _bmad-output/initiative-task-tracker/initiative-task-tracker.md, section Requirements (R1)
- prd — _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md, sections Epic map (E01), Invariants, Shared nouns and seams
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, sections Invariants and decisions (AD-1..AD-6, AD-8..AD-11), Consistency conventions, Structural seed and operations

## Notes

- Decision: 2026-12-01 — build order: service skeleton (1) → shared model and overdue rule (2) → stored and served tasks (3) → create form (4) → edit and reassign (5) → deploy to dev (6). Stories 1 and 2 are standalone foundation stories at the run brief's request; AD-10 also requires the scripts story first.
- Decision: 2026-12-01 — the deploy story (6) waits on 3 and 4 because its redeploy check creates a task through the API.
- Decision: 2026-12-01 — the deploy story (6) is separate and gated by an `unknown` on AQ-1 / AQ-3, per the arch spine's deploy contract; no other story waits on it.
- Assumption: until E02 and E03 land, `/tasks` and `/dashboard` render placeholder pages so AD-11's routes all resolve; E02 and E03 replace them.
- Assumption: title and description length limits are the E01 builder's call (arch "Explicitly deferred decisions"), stated in story 2's plan.
- Assumption: OQ-1, OQ-4 and OQ-8 do not block refinement: INV-3 binds the status set, delete is held in "Later", and the sample-user list is a seed constant (AD-6).
- Open question: OQ-8 — how many sample users, real or fictional names; product owner.
- Open question: no UX design exists for the form; the builder will guess layout and states (see initiative Notes).
