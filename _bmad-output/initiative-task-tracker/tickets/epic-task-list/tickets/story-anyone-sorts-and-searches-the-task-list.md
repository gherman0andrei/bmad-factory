---
id: 2
type: story
title: "Anyone sorts and searches the task list"
parent: epic-task-list
covers: [R4]
after: [1]
refined: true
hitl: false
risk: low
---

# Anyone sorts and searches the task list

## Description

The list sorts by any shown column in either direction and narrows to tasks matching a search text, with both kept in the URL beside the filters.

This adds search and sort parameters to the shared list-query schema from story 1 (AD-7 leaves them to this epic), serving UJ-3's "search the list for a specific task".

## Requirements

1. **Sort by any shown column** (R4)
   **Given** the list on seeded data
   **When** the user sorts by title, status, priority, due date or assignee, ascending then descending
   **Then** the rows follow that order each time
   **And** priority sorts by urgency (`low` < `medium` < `high`), status by progress (`todo` < `in-progress` < `done`), and tasks with no due date or no assignee come last in both directions

2. **Search narrows the list** (R4)
   **Given** a word taken from one seeded task's title
   **When** the user searches that word in a different letter case
   **Then** the list shows exactly the tasks whose title or description contains that text, case-insensitively
   **And** a search matching nothing shows an empty-list message

3. **Search, sort and filters combine and live in the URL** (R4)
   **Given** a search, a sort and a status filter applied together
   **When** the page is reloaded or the URL is opened in a new tab
   **Then** the same rows appear in the same order
   **And** `GET /api/tasks` with the same parameters returns the same rows in the same order

4. **Invalid sort parameters are refused** (R4)
   **Given** the seeded API
   **When** `GET /api/tasks` receives an unknown sort column or direction
   **Then** it returns 400 `VALIDATION_FAILED` naming the parameter

## Constraints

- AD-7: search and sort parameters (for example `q`, `sort`, `dir`) are defined in the same shared list-query schema; sorting and searching run in the task-query service.

## Boundaries

- Must not change: filter parameters, overdue highlight and row-to-form behaviour from story 1.
- Out: full-text search beyond case-insensitive substring (arch deferred decisions).

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-task-list/epic-task-list.md, section Requirements (R4)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-7)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Explicitly deferred decisions

## Notes

- Assumption: search matches title and description; the default order with no sort chosen is newest created first. Both need the product owner's confirmation.
- Open question: which fields search matches and the list's default order (see epic Notes); product owner.
