---
type: initiative
title: "Task Tracker"
parent: none
sources:
  - _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md
companions:
  - _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md
  - _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md
risk: high
---

# Task Tracker

## Description

A small internal web app where a team creates tasks, assigns them to fixed sample users, finds work in a filtered list, and spots late work on a dashboard, shipped as one TypeScript service from CI to the dev environment. Scope, journeys and OKRs come from the [initiative PRD](prd-task-tracker/prd-task-tracker.md); the build substrate (modular monolith, SQLite, one shared overdue rule, AD-1..AD-11) comes from the [architecture spine](arch-spine-task-tracker/arch-spine-task-tracker.md).

## Outcome

Team leads find overdue high-priority work and reassign it in one place, in 60 s or less (OKR-1, Good band), and the team tracks at least 80% of its active work in the app instead of the spreadsheet within 2 weeks of dev release (OKR-2, Good band).

## Requirements

- R1 (E01): A member creates a task and a lead changes its assignee on the dev environment, with the app running as one service from CI to dev and tests in CI.
- R2 (E02): A lead filters seeded tasks to overdue high-priority work and reaches the edit form in one step; the list sorts, searches, filters by status and assignee, and highlights overdue tasks.
- R3 (E03): The dashboard's counts by status and its overdue count match the list for the seed set, including overdue boundary cases, and each count links to the matching list view.

## Constraints

- C1 (INV-1): One deployable TypeScript service; `typecheck`, `test` and `build` scripts exist and pass in `CI / verify`, and `deploy-dev.yml` deploys with no manual step.
- C2 (INV-2): Every new behaviour merges with automated tests covering it.
- C3 (INV-3): A task's status is exactly one of `todo`, `in-progress`, `done`.
- C4 (INV-4): Overdue means due date before today and status not `done`; no due date is never overdue; list highlight, filter and dashboard use one shared definition, with boundary cases tested in CI.
- C5 (INV-5): A task's assignee is empty or one of the fixed sample users.
- C6 (INV-6): Every task write is validated on the server with the same rules the form shows.
- C7 (INV-7): No authentication; dev environment only; no real personal or sensitive data.

## Done when

- OKR-1: a team lead's timed walkthrough on freshly seeded dev data finds an overdue high-priority task and reassigns it in ≤ 90 s (Passable), ≤ 60 s (Good); read by a person at the end of the delivery.
- Counter-metric: the same walkthrough times a member creating a task through the form at about 30 s or less.
- OKR-2: the lead's count of spreadsheet rows vs app tasks, 2 weeks after dev release, shows ≥ 50% (Passable), ≥ 80% (Good) of active work in the app.
- Quality gate: every merged story passed `CI / verify` (typecheck, test, build), with the overdue boundary tests in it.
- `GET /api/health` on the dev environment returns 200 after a green `main`, with no manual deploy step.

## Boundaries

- Out: authentication and accounts, a `blocked` status or flag, workload-per-person view, delete or archive, spreadsheet import (PRD "Later").
- Out: comments, attachments, notifications, multiple projects, sprints, boards, time tracking, task dependencies (PRD "Never").
- Touch point: `.github/workflows/ci.yml` — runs the npm scripts this app adds; owner: repository owner (scripts added by epic-task-records)
- Touch point: `.github/workflows/deploy-dev.yml` — changed: its silent-skip branch is removed and `deploy:dev` is added; owner: repository owner (change made by epic-task-records story 6)
- Touch point: root `tsconfig.json` and factory scripts — must keep type-checking unchanged; owner: repository owner (protected by epic-task-records story 1)
- Tracer path (UJ-1): dashboard overdue count (E03) → list filtered to overdue, high priority (E02) → edit form, change assignee, save (E01).

## References

- prd — _bmad-output/initiative-task-tracker/prd-task-tracker/prd-task-tracker.md, sections OKRs, Invariants, Epic map, Deferred decisions and risks
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, sections Invariants and decisions (AD-1..AD-11), Consistency conventions, Structural seed and operations, Open questions

## Notes

- Decision: 2026-12-01 — PRD v1.4.0 and arch spine v1.0.0 adopted as settled per the backlog run's brief, although both files still carry `status: draft`.
- Decision: 2026-12-01 — epics adopted verbatim from the PRD epic map (E01, E02, E03) in its order; foundational stories (service skeleton and CI scripts, shared task model and overdue rule) open E01 at the run brief's explicit request and per AD-10.
- Decision: 2026-12-01 — E03 is ordered last and no other epic waits on it, so deferring it (OQ-6) changes nothing in E01 or E02.
- Assumption: OQ-3 ("today" for overdue) is settled at architecture level by AD-4; only its value remains open (AQ-2).
- Assumption: the arch spine settles every shared contract the three epics need, so no `arch-epic` is run before slicing.
- Open question: OQ-1 — add a `blocked` status, a flag, or drop "blocked" from v1? INV-3 binds until answered; product owner.
- Open question: OQ-4 — can tasks be deleted or archived in v1? Held in "Later" with no story; product owner.
- Open question: OQ-5 / AQ-1 / AQ-3 — where dev runs, whether it gives persistent storage for `DATA_DIR`, whether it is reachable only inside the company network, and whether it needs a container image; repository owner. Gates story 1.6 (deploy to dev).
- Open question: OQ-6 — ship E03 Dashboard in release 1, or defer it behind E01 and E02? Product owner.
- Open question: OQ-7 — confirm the OKR-1 and OKR-2 bands and who runs the timed walkthrough and the adoption count; team lead / product owner. No story owns these reads: they are manual and sit in Done when; OKR-1 and OKR-2 are held at initiative level, with E01–E03 each moving them.
- Open question: OQ-8 — how many sample users, and real team names or fictional ones? Product owner; a seed-constant change only (AD-6), so it does not block story 1.3.
- Open question: OQ-9 / AQ-5 — is dev the team's working instance, and what data loss is acceptable (backups)? Product owner with repository owner; before OKR-2 is read.
- Open question: AQ-2 — which IANA timezone defines "today" for overdue? `TEAM_TIMEZONE` defaults to `UTC` until answered; product owner, before E02 ships the highlight.
- Open question: AQ-4 — is "fewer than 20 users and 5,000 tasks" right? Team lead, before E02.
- Open question: no UX design (`ux-system`) exists for the form, list and dashboard; builders will guess layout and states. Recommend Sally (`bmad-agent-ux-designer`) in a fresh chat, or record a decline.
