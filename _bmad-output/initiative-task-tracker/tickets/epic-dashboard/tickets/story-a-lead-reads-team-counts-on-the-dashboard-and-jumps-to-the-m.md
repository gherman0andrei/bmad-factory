---
id: 1
type: story
title: "A lead reads team counts on the dashboard and jumps to the matching list"
parent: epic-dashboard
covers: [R1, R2]
after: ['1.3', '2.1', '2.2']
refined: true
hitl: false
risk: medium
---

# A lead reads team counts on the dashboard and jumps to the matching list

## Description

The dashboard at /dashboard shows how many tasks are in each status and how many are overdue, from the same query service as the list, and each count opens the matching filtered list. It replaces the /dashboard placeholder from story 1.4.

This starts the UJ-1 tracer path and serves UJ-3. It needs the list page and list-query schema from story 2.1 for its links.

## Requirements

1. **Counts by status and overdue** (R1)
   **Given** freshly seeded data and a fixed clock
   **When** a user opens `/dashboard`
   **Then** it shows one count each for `todo`, `in-progress` and `done`, and one overdue count
   **And** the three status counts add up to the total number of tasks

2. **Counts match the list** (R1)
   **Given** the seed set with its overdue boundary cases (due yesterday not done, due today, past due but `done`, no due date)
   **When** `GET /api/dashboard` is compared with `GET /api/tasks?status=<s>` for each status and with `GET /api/tasks?overdue=true`
   **Then** each count equals the number of items the list returns for the same parameters

3. **Counts follow changes** (R1)
   **Given** the dashboard on seeded data
   **When** an overdue task is saved as `done` and the dashboard is reopened
   **Then** the overdue count drops by one, `done` rises by one, and the task's previous status count drops by one

4. **Each count opens the matching list** (R2)
   **Given** the dashboard
   **When** the user clicks the `in-progress` count, and separately the overdue count
   **Then** the app opens `/tasks?status=in-progress`, and `/tasks?overdue=true`, built from the shared list-query schema
   **And** the list shows exactly as many rows as the clicked count

5. **Empty store** (R1)
   **Given** no tasks in the store
   **When** the dashboard opens
   **Then** every count shows 0 and the links still open the list

## Constraints

- AD-4 / AD-7: counts come from the same task-query service and shared overdue rule as the list; the client never recomputes overdue; links use only list-query schema parameters.
- AD-11: the page lives at `/dashboard`, replacing the placeholder from story 1.4.

## Boundaries

- Must not change: list filtering and the overdue highlight from story 2.1.

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-dashboard/epic-dashboard.md, section Requirements (R1, R2)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-4, AD-7, AD-11)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Explicitly deferred decisions

## Notes

- Assumption: the `GET /api/dashboard` response shape is the builder's call (arch deferred decisions); counts ignore list filters.
- Open question: OQ-6 — whether the dashboard ships in release 1; product owner. Nothing waits on this story.
- Open question: no UX design exists for the dashboard (see initiative Notes).
