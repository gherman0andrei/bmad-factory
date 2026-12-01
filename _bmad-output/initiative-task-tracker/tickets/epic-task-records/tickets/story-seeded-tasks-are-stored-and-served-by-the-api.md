---
id: 3
type: story
title: "Seeded tasks are stored and served by the API"
parent: epic-task-records
covers: [R3, R4]
after: [2]
refined: true
hitl: false
risk: medium
---

# Seeded tasks are stored and served by the API

## Description

Tasks and sample users live in SQLite, a fresh instance seeds them, and the API lists and returns tasks with their overdue flag and lists the users. Stories 4, 5 and epics 2 and 3 read through this API; story 2.1 relies on the seed holding an overdue high-priority task.

This story delivers R4 and the API half of R3 (the `overdue` flag on every returned task). The seed set is also what makes the OKR-1 timed walkthrough repeatable (AD-8).

## Requirements

1. **A fresh instance seeds users and tasks** (R4)
   **Given** an empty `DATA_DIR`
   **When** the service starts
   **Then** `GET /api/users` returns `{ items: [...] }` with every sample user, each with a stable slug id and a name
   **And** `GET /api/tasks` returns `{ items: [...] }` with seed tasks covering every status, every priority, an unassigned task, a task with no due date, and tasks due yesterday, today and tomorrow relative to the team's today, including one past due but `done`, and at least one overdue task with priority `high`

2. **Data survives a restart and is not reseeded** (R4)
   **Given** a started instance whose seed tasks were changed through the store
   **When** the service restarts on the same `DATA_DIR`
   **Then** the changed tasks are returned unchanged and no seed tasks are added again

3. **Every returned task carries the overdue flag** (R3)
   **Given** the seed set and a fixed clock
   **When** `GET /api/tasks` and `GET /api/tasks/:id` are called
   **Then** every task has `overdue: true` or `false` matching the shared overdue rule for the team's today
   **And** with `TEAM_TIMEZONE` unset, today is the UTC date; with it set, today is the date in that timezone
   **And** the flag is never stored in the database

4. **One task by id, or not found** (R4)
   **Given** a seeded instance
   **When** `GET /api/tasks/:id` is called with an existing id and with an unknown id
   **Then** the first returns the task in camelCase JSON with `dueDate` as `YYYY-MM-DD` and ISO `createdAt` / `updatedAt`
   **And** the second returns 404 with `{ "error": { "code": "NOT_FOUND", … } }`

5. **Seed reset is guarded** (R4)
   **Given** a seeded instance with changed tasks
   **When** `npm run seed -- --reset` runs without `ALLOW_SEED_RESET=true`
   **Then** it refuses, exits non-zero, and no task changes
   **And** with `ALLOW_SEED_RESET=true` it wipes and reseeds tasks with due dates relative to today, leaving users in place

6. **Schema is migrated forward only** (R4)
   **Given** a database at an earlier migration
   **When** the service starts
   **Then** pending migrations apply in order and are recorded, and already-applied ones are not rerun
   **And** tests run the same migrations against an in-memory database

## Constraints

- AD-5: one SQLite file at `${DATA_DIR}/tasks.db` via `better-sqlite3`, only from the repository layer; migrations are TS modules exporting SQL strings; no ORM.
- AD-4: services apply `isOverdue` with "today" from an injected clock and `TEAM_TIMEZONE`; no `new Date()` in domain or service code; SQL never encodes the overdue predicate.
- AD-6: users upserted from one seed constant on every start; `tasks.assignee_id` nullable, referencing `users.id`.
- Logging: never log task descriptions.

## Boundaries

- Must not change: `GET /api/health` and the scripts from story 1.
- Query parameters on `GET /api/tasks` belong to epic 2 (AD-7); here it returns all tasks.

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-task-records/epic-task-records.md, section Requirements (R3, R4)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-4, AD-5, AD-6, AD-8)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Structural seed and operations

## Notes

- Open question: OQ-8 — how many sample users and real or fictional names; the builder uses a small fictional set until answered (a seed-constant change, AD-6).
- Story 1.1 left no Fastify error handler: body-parse errors (e.g. malformed JSON, even on unknown /api paths) and thrown errors return Fastify's default shape; add a setErrorHandler mapping to the { error: { code, message, fields? } } envelope (VALIDATION_FAILED / INTERNAL).
