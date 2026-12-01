---
type: epic
title: "Task list"
parent: initiative-task-tracker
covers: [R2]
sources:
  - _bmad-output/initiative-task-tracker/initiative-task-tracker.md
  - _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md
companions:
  - _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md
after: []
refined: true
risk: high
---

# Task list

## Description

The finding surface (PRD E02): a list of all tasks at `/tasks` with filters by status, assignee, priority and overdue, sorting, search, and overdue highlighting from the shared rule, all evaluated on the server through one list-query contract (AD-7). It carries the OKR-1 path from the list to the edit form built in E01.

## Outcome

A lead filters seeded tasks to overdue high-priority work and opens one for editing in one step, so finding and reassigning late work fits in 60 s (OKR-1, Good band).

## Requirements

- R1 (parent R2; PRD E02; arch AD-7): The list at `/tasks` shows every task's title, status, priority, due date and assignee, and filters by `status` (repeatable), `assignee` (user id or `none`), `priority` (repeatable) and `overdue=true`; filter state lives in the URL and `GET /api/tasks` accepts the same parameters, refusing invalid ones with `VALIDATION_FAILED`.
- R2 (parent R2; PRD INV-4; arch AD-4): Overdue tasks are visibly highlighted from the server's `overdue` flag, and the highlight and the `overdue=true` filter always select the same tasks.
- R3 (parent R2; PRD UJ-1; arch AD-11): One click on a list row opens that task's edit form at `/tasks/:id`.
- R4 (parent R2; PRD E02 "sorting, search"; arch AD-7): The list sorts by any shown column in either direction and narrows to tasks matching a case-insensitive search text, with sort and search kept in the URL alongside the filters.
- R5 (parent R2; PRD OKR-1; arch AD-8): On freshly seeded data, the list filtered to overdue and high priority shows at least one task, so the OKR-1 timed walkthrough is repeatable.

## Constraints

- Inherits C1–C7 from the [initiative](../../initiative-task-tracker.md); the client never recomputes overdue (AD-4).
- AD-7: filter parameter names are fixed (`status`, `assignee`, `priority`, `overdue`); E02 defines search and sort parameters in the same shared schema; E03 builds its links from it.
- AD-4: the overdue predicate is never encoded in SQL; services apply the shared rule.

## Done when

- A lead filters seeded data to overdue high-priority tasks and reaches the edit form in one step (PRD E02 done line), proven by tests and by the end-of-delivery OKR-1 timed walkthrough (≤ 90 s Passable, ≤ 60 s Good).
- Highlight and overdue filter agree on the seed set, including the boundary cases, in CI.
- Every R1–R5 behaviour is covered by automated tests (INV-2).

## Boundaries

- Belongs to E01: the Task model, the overdue rule, the edit form at `/tasks/:id`, the router and `GET /api/tasks` without query support.
- Belongs to E03: counts and the dashboard page.
- Out: full-text search beyond case-insensitive substring; end-to-end browser tests (arch "Explicitly deferred decisions"); workload-per-person view.

## References

- parent — _bmad-output/initiative-task-tracker/initiative-task-tracker.md, section Requirements (R2)
- prd — _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md, sections Epic map (E02), OKRs, Journeys
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, sections AD-4, AD-7, AD-8, AD-11, Contract index

## Notes

- Waits on epic-task-records because: it needs the stored Task model, `GET /api/tasks` with the `overdue` flag, the client router, and the edit form at `/tasks/:id`.
- Decision: 2026-12-01 — two stories: filters, highlight and row-to-form first (the OKR-1 path), then sort and search, which reuse the same list-query schema.
- Open question: AQ-2 — the team timezone value; the highlight ships on the `UTC` default until answered.
- Open question: AQ-4 — scale assumption (fewer than 20 users, 5,000 tasks) behind in-memory filtering.
- Open question: which fields search matches (title only, or title and description) and the list's default order; product owner. Story 2 assumes title and description, newest first.
- Open question: no UX design exists for the list; the builder will guess layout and the highlight style (see initiative Notes).
