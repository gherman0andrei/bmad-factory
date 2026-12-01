---
id: 1
type: story
title: "A lead filters the list down to overdue high-priority work"
parent: epic-task-list
covers: [R1, R2, R3, R5]
after: ['1.3', '1.5']
refined: true
hitl: false
risk: high
---

# A lead filters the list down to overdue high-priority work

## Description

The list at /tasks shows every task, filters by status, assignee, priority and overdue through the URL and the shared list-query schema, highlights overdue tasks, and opens a row's edit form in one click. It replaces the /tasks placeholder from story 1.4, and epic 3 links into this list.

This is the OKR-1 path from the list to the edit form built in story 1.5. It creates the shared list-query schema (AD-7) that story 2 extends with search and sort and the dashboard uses for its links.

## Requirements

1. **The list shows every task** (R1)
   **Given** freshly seeded data
   **When** a user opens `/tasks` with no parameters
   **Then** every task appears once with its title, status, priority, due date (blank when none) and assignee name (blank when none)

2. **Filters narrow the list and live in the URL** (R1)
   **Given** the list on seeded data
   **When** the user filters to status `todo` and `in-progress`, assignee `none`, and priority `high`
   **Then** only tasks matching all three appear
   **And** the URL holds `status=todo&status=in-progress&assignee=none&priority=high`, and reloading or opening that URL shows the same list

3. **The API filters with the same parameters** (R1)
   **Given** the seeded API
   **When** `GET /api/tasks` is called with the parameters from criterion 2, and with `assignee=<a user id>`
   **Then** it returns exactly the tasks the page shows for those parameters

4. **Invalid parameters are refused** (R1)
   **Given** the seeded API
   **When** `GET /api/tasks` receives `status=blocked`, `priority=urgent`, `overdue=maybe` or `assignee=u-nobody`
   **Then** it returns 400 `VALIDATION_FAILED` naming the parameter in `fields`
   **And** the list page, opened with such a URL, says the filter is invalid instead of showing a wrong list

5. **Overdue tasks are highlighted** (R2)
   **Given** the seed set's overdue boundary cases and a fixed clock
   **When** the list is shown
   **Then** the task due yesterday and not done is highlighted
   **And** the task due today, the past-due `done` task, and the task with no due date are not highlighted

6. **Highlight and overdue filter agree** (R2)
   **Given** the seed set and a fixed clock
   **When** the list is filtered with `overdue=true`
   **Then** the shown tasks are exactly the highlighted tasks of the unfiltered list
   **And** the client renders the server's `overdue` flag and never computes it

7. **One click opens the edit form** (R3)
   **Given** a filtered list
   **When** the user clicks a task's row
   **Then** the app opens `/tasks/<its id>` showing that task in the edit form

8. **The OKR-1 path works on fresh seed data** (R5)
   **Given** data freshly seeded or reset with `npm run seed -- --reset`
   **When** the list is opened with `overdue=true&priority=high`
   **Then** at least one task appears

## Constraints

- AD-7: parameter names are exactly `status` (repeatable), `assignee` (user id or `none`), `priority` (repeatable), `overdue` (`true`); one shared list-query schema used by the page and `GET /api/tasks`; filtering runs in the task-query service.
- AD-4: the service applies the shared overdue rule in memory; SQL never encodes it.

## Boundaries

- Must not change: `GET /api/tasks` with no parameters returns every task, as epic 3 and story 1.3 expect.
- Must not change: the edit form's behaviour from story 1.5.

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-task-list/epic-task-list.md, section Requirements (R1, R2, R3, R5)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-4, AD-7, AD-8, AD-11)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Contract index

## Notes

- High risk: this is the OKR-1 path and a second place overdue shows (INV-4). Check beyond the criteria: run criteria 5 and 6 with a clock set so the team date differs from the UTC date.
- Open question: AQ-2 — team timezone value; highlight ships on the `UTC` default.
- Open question: no UX design exists for the list; the builder chooses layout, filter controls and the highlight style (see initiative Notes).
