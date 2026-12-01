---
id: 2
type: story
title: "Tasks share one model, one set of rules and one overdue rule"
parent: epic-task-records
covers: [R2, R3]
after: [1]
refined: true
hitl: false
risk: high
---

# Tasks share one model, one set of rules and one overdue rule

## Description

The shared module defines the Task and User types, the status and priority values, the create and update rules, and the overdue rule with its boundary cases tested, for the server and client to import.

These are the shared contracts every later story and epic imports (arch Contract index). This story delivers R2 as rules and R3's rule and boundary tests; story 3 delivers the `overdue` flag on API responses.

## Requirements

1. **Valid task input is accepted** (R2)
   **Given** the shared create-task rules
   **When** an input with a non-empty title, a description, status `todo`, priority `high`, due date `2026-12-31` and an assignee id is checked
   **Then** it passes
   **And** an input with only a title passes, with the documented defaults for status and priority and no due date or assignee

2. **Invalid task input is refused per field** (R2)
   **Given** the shared create-task rules
   **When** inputs with an empty title, status `blocked`, priority `urgent`, due date `31/12/2026` or `2026-02-30`, or `assigneeId: 42` are checked
   **Then** each is refused with a message naming the failing field

3. **Update rules accept partial input** (R2)
   **Given** the shared update-task rules
   **When** an input changing only `status`, or only setting `assigneeId` to null, is checked
   **Then** it passes
   **And** the same field values refused in criterion 2 are refused here too

4. **Status and priority are closed sets** (R2)
   **Given** the exported status and priority values
   **When** they are listed
   **Then** status is exactly `todo`, `in-progress`, `done` and priority is exactly `low`, `medium`, `high`

5. **Overdue boundary cases** (R3)
   **Given** `today` is `2026-12-01`
   **When** the overdue rule is applied
   **Then** a task due `2026-11-30` with status `todo` or `in-progress` is overdue
   **And** a task due `2026-12-01` is not overdue
   **And** a task due `2026-11-30` with status `done` is not overdue
   **And** a task with no due date is not overdue

6. **"Today" follows the team timezone** (R3)
   **Given** the instant `2026-12-01T23:30:00Z` and a task due `2026-12-01` with status `todo`
   **When** the shared today-from-instant helper is given that instant with timezone `Pacific/Auckland`, and its result passed to the overdue rule
   **Then** today is `2026-12-02` and the task is overdue
   **And** with timezone `UTC` today is `2026-12-01` and the task is not overdue

7. **The rules run in CI** (R3)
   **Given** the shared tests for criteria 1–6
   **When** `npm test` runs in `CI / verify`
   **Then** they run and any failure fails the check

## Constraints

- AD-2: the shared module imports only Zod and does no I/O; it never reads the clock itself — "today" is passed in.
- AD-4: one exported function `isOverdue(task, today)` with `today` as `YYYY-MM-DD`; the client never recomputes overdue.
- AD-6: `assigneeId` is `string | null`; checking that the id is a known user is the server's job (story 3, 4).
- The `TEAM_TIMEZONE` default of `UTC` is read in server config and tested in story 3, not here.

## Boundaries

- Must not change: the scripts and health behaviour from story 1.

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-task-records/epic-task-records.md, section Requirements (R2, R3)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-3, AD-4, AD-6)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Consistency conventions

## Notes

- High risk: a wrong overdue rule breaks INV-4 in all three epics. Check beyond the criteria: a reviewer reads the boundary test table against INV-4's wording before merge.
- Assumption: default status `todo` and default priority `medium` on create; title and description length limits are the builder's call (arch deferred decisions), stated in the plan.
- Open question: AQ-2 — the team timezone value; `UTC` is the default until answered.
