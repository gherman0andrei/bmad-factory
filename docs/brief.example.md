# Project Brief: Task Tracker

## Background

Our team tracks work in spreadsheets and chat threads. Nobody can see at a glance what is assigned, what is late, or who is overloaded.

## Goal

A small internal web app where a team creates tasks, assigns them to people, and tracks progress.

## Who uses it

- **Team members** add and update their own tasks.
- **Team leads** assign work and spot overdue or blocked tasks.

## What we need

- Tasks with a title, description, status (`todo`, `in-progress`, `done`), priority, due date and assignee.
- A task list with sorting, search, and filters by status and assignee; overdue tasks highlighted.
- Create and edit tasks in a form with validation.
- A dashboard with counts by status and the number of overdue tasks.

## Constraints

- TypeScript end to end; tests for every new behaviour.
- Runs as one deployable service so it can go to a dev environment from CI.
- No authentication in the first version: use a fixed list of sample users.

## Out of scope

- Comments, attachments, notifications, multiple projects.

## How we'll know it worked

- A team lead can find overdue high-priority tasks and reassign them in under a minute.
