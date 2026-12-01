---
id: 5
type: story
title: "A lead edits and reassigns a task"
parent: epic-task-records
covers: [R6]
after: [4]
refined: true
hitl: false
risk: medium
---

# A lead edits and reassigns a task

## Description

Opening /tasks/:id shows a task in the form; a lead changes its status, assignee or any other field, saves, and sees the saved values. Epic 2's list rows open this page.

This is the last step of UJ-1 (reassign) and the status moves of UJ-2, and it completes the epic's "a lead changes its assignee" done line.

## Requirements

1. **The edit page shows the stored task** (R6)
   **Given** a seeded task
   **When** a user opens `/tasks/<its id>`
   **Then** the form shows its title, description, status, priority, due date and assignee as stored

2. **A lead reassigns a task** (R6)
   **Given** a task assigned to one sample user
   **When** the lead picks another sample user and saves
   **Then** `PATCH /api/tasks/:id` returns 200 with the new `assigneeId` and a later `updatedAt`
   **And** reloading the page shows the new assignee

3. **A task can be unassigned** (R6)
   **Given** an assigned task
   **When** the lead sets the assignee to "none" and saves
   **Then** the stored `assigneeId` is null and the page shows no assignee

4. **Status moves between any two values** (R6)
   **Given** a task with status `todo`
   **When** it is saved as `done`, then `in-progress`, then `todo`, then `in-progress`, then `done`, then `todo`
   **Then** each save succeeds and the stored status is the one saved

5. **A partial update changes only what was sent** (R6)
   **Given** a task with every field set
   **When** `PATCH /api/tasks/:id` receives only `{ "priority": "low" }`
   **Then** only priority changes and the other fields keep their values

6. **Invalid edits are refused** (R6)
   **Given** an existing task
   **When** `PATCH /api/tasks/:id` receives an empty title, status `blocked`, or `assigneeId: "u-nobody"`
   **Then** it returns 400 `VALIDATION_FAILED` with the failing field in `fields`, the task is unchanged, and the form shows the message beside the field

7. **Unknown task** (R6)
   **Given** no task with id `X`
   **When** `GET` or `PATCH /api/tasks/X` is called, or the browser opens `/tasks/X`
   **Then** the API returns 404 `NOT_FOUND` and the page says the task was not found

8. **The overdue flag follows the edit** (R6)
   **Given** an overdue task
   **When** its status is saved as `done`
   **Then** the response and the next `GET` show `overdue: false`

## Constraints

- AD-3: same shared update rules on form and server; consistency conventions: `PATCH` with partial body, last write wins, one transaction per write.

## Boundaries

- Must not change: creating a task at `/tasks/new` (story 4).

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-task-records/epic-task-records.md, section Requirements (R6)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-3, AD-6, AD-11)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Consistency conventions

## Notes

- Open question: no UX design exists for the edit page (see initiative Notes).
