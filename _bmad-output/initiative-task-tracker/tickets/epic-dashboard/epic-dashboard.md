---
type: epic
title: "Dashboard"
parent: initiative-task-tracker
covers: [R3]
sources:
  - _bmad-output/initiative-task-tracker/initiative-task-tracker.md
  - _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md
companions:
  - _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md
after: []
refined: true
risk: medium
---

# Dashboard

## Description

The at-a-glance view (PRD E03): counts of tasks by status and the overdue count at `/dashboard`, computed by the same task-query service as the list (AD-4, AD-7), each linking through to the matching list view. It starts the UJ-1 tracer path.

## Outcome

A lead sees how much work sits in each status and how much is overdue, and gets to that work in one click (UJ-1, UJ-3; moves OKR-2).

## Requirements

- R1 (parent R3; PRD E03; arch AD-4, AD-7): `/dashboard` shows the number of tasks in each status (`todo`, `in-progress`, `done`) and the number of overdue tasks, served by `GET /api/dashboard` from the same task-query service and overdue rule as the list, so each count equals the list's result for the same filter on the seed set, including the overdue boundary cases.
- R2 (parent R3; PRD UJ-1; arch AD-7, AD-11): Each count links to `/tasks` with the matching list-query parameters, built from the shared list-query schema.

## Constraints

- Inherits C1–C7 from the [initiative](../../initiative-task-tracker.md); the client never recomputes overdue (AD-4).
- AD-7: dashboard links use only parameters the shared list-query schema defines.

## Done when

- Dashboard counts match the list for the seed set, including overdue boundary cases (PRD E03 done line), proven in CI.
- Each count opens the matching filtered list in one click.
- Moves OKR-2 (≥ 50% Passable, ≥ 80% Good), read at initiative level by a person (see initiative Done when and OQ-7).
- Every R1–R2 behaviour is covered by automated tests (INV-2).

## Boundaries

- Belongs to E02: the list page and list-query schema it links into.
- Out: counts that respect list filters, per-person workload counts, charts.

## References

- parent — _bmad-output/initiative-task-tracker/initiative-task-tracker.md, section Requirements (R3)
- prd — _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md, sections Epic map (E03), Journeys
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, sections AD-4, AD-7, AD-11, Explicitly deferred decisions

## Notes

- Waits on epic-task-records because: it needs the stored Task model and the shared overdue rule.
- Waits on epic-task-list because: its links target the list page and the list-query schema E02 builds.
- Decision: 2026-12-01 — story 1 waits on 2.2 as well as 2.1: both change the shared list-query schema and task-query service, so they must not be built at once.
- Decision: 2026-12-01 — one story: counts and link-through verify together as one journey.
- Assumption: the dashboard response shape is the E03 builder's call (arch "Explicitly deferred decisions"); counts ignore list filters.
- Open question: OQ-6 — ship the dashboard in release 1 or defer it; product owner. Nothing else waits on this epic.
- Open question: OQ-1 — if a `blocked` status or flag is added, the dashboard likely gains a count; product owner.
- Open question: no UX design exists for the dashboard; the builder will guess layout (see initiative Notes).
