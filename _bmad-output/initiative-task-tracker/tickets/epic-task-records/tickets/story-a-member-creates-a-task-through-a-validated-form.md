---
id: 4
type: story
title: "A member creates a task through a validated form"
parent: epic-task-records
covers: [R5]
after: [3]
refined: true
hitl: false
risk: medium
---

# A member creates a task through a validated form

## Description

A member fills the form at /tasks/new and saves a task the server stores, or sees each field's message when the server refuses the input; the client router with every AD-11 path, and placeholder /tasks and /dashboard pages for epics 2 and 3 to replace, lands here.

This is UJ-2's first step and the counter-metric's timed action (create a task in about 30 s). Story 5 reuses this form for editing.

## Requirements

1. **A member creates a task** (R5)
   **Given** the app open at `/tasks/new` on seeded data
   **When** the member enters a title, description, priority `high`, a due date, picks a sample user as assignee, and saves
   **Then** `POST /api/tasks` returns 201 with the new task, its UUID id and `overdue` flag
   **And** the app navigates to `/tasks/<the new id>`, and `GET /api/tasks/<the new id>` returns the saved values (story 5 fills that page)

2. **The assignee comes only from the users API** (R5)
   **Given** the form at `/tasks/new`
   **When** the member opens the assignee choice
   **Then** it lists exactly the users `GET /api/users` returns, plus "none"
   **And** there is no free-text assignee entry

3. **The form refuses invalid input before sending** (R5)
   **Given** the form at `/tasks/new`
   **When** the member saves with an empty title or an invalid due date
   **Then** the form shows the shared rules' message beside each failing field and sends nothing

4. **The server refuses invalid input with the same rules** (R5)
   **Given** the running API
   **When** `POST /api/tasks` receives an empty title, status `blocked`, priority `urgent`, or a malformed due date
   **Then** it returns 400 `{ "error": { "code": "VALIDATION_FAILED", "message": …, "fields": { <field>: <message> } } }` and stores nothing

5. **Unknown assignee is refused** (R5)
   **Given** the running API
   **When** `POST /api/tasks` receives `assigneeId: "u-nobody"`
   **Then** it returns 400 `VALIDATION_FAILED` with `fields.assigneeId` and stores nothing

6. **Server refusals reach the form** (R5)
   **Given** the server refuses a submission the form let through (for example an assignee removed from the seed)
   **When** the response arrives
   **Then** the form shows each message in `fields` beside its field and keeps the member's input

7. **Every page path resolves** (R5)
   **Given** the built app
   **When** the browser opens `/`, `/tasks`, `/tasks/new`, `/tasks/<an id>` and `/dashboard`
   **Then** `/` redirects to `/tasks`, `/tasks/new` shows the form, and the other paths render a page (placeholders for `/tasks` and `/dashboard` until epics 2 and 3)

## Constraints

- AD-3: the form validates with the shared create rules and shows their messages; no hand-written duplicate rules.
- AD-11: this story picks the client router (small, justified in the plan) and owns the paths.
- Client data access goes through one typed `fetch` wrapper; pages re-fetch after a write.

## Boundaries

- Must not change: the seed, `GET` routes and overdue flag from story 3.

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-task-records/epic-task-records.md, section Requirements (R5)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-3, AD-6, AD-11)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Consistency conventions

## Notes

- Open question: no UX design exists for the form; the builder chooses layout and field order (see initiative Notes). The ~30 s counter-metric is read in the end-of-delivery walkthrough, not in this story.
