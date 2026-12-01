---
id: 1
type: story
title: "The service builds, boots and passes CI with real tests"
parent: epic-task-records
covers: [R1]
after: []
refined: true
hitl: false
risk: medium
---

# The service builds, boots and passes CI with real tests

## Description

The repo gains one Fastify + React service whose test, build, start, seed and dev scripts exist, so CI fails on a broken test, a missing test, or a build that cannot boot and answer the health check. Every other story builds on these scripts.

This is the foundation story the arch spine requires before any other story merges (AD-10). It proves the one-service shape (AD-1) and closes the gap where `CI / verify` silently skips missing scripts (INV-1), so later stories cannot merge untested work.

## Requirements

1. **Scripts exist and pass** (R1)
   **Given** a clean checkout after `npm ci`
   **When** `npm run typecheck`, `npm test` and `npm run build` run in turn
   **Then** each exits 0
   **And** `package.json` defines `test`, `build`, `start`, `seed` and `dev` scripts, so CI's `--if-present` runs every one of `typecheck`, `test` and `build`

2. **Type-check covers all three configs** (R1)
   **Given** a type error placed in server code, then in client code, then in a factory script under `.sandcastle/`
   **When** `npm run typecheck` runs
   **Then** it fails in each case
   **And** with no type errors the factory scripts still type-check unchanged

3. **The built service boots and answers health** (R1)
   **Given** the output of `npm run build`
   **When** `npm start` runs
   **Then** `GET /api/health` returns 200 with a JSON body
   **And** `GET /` and any other non-`/api` path return the built client's `index.html`

4. **A broken build fails CI** (R1)
   **Given** the automated test that builds the service, boots the built entry and requests `GET /api/health`
   **When** the build output cannot start or health does not return 200
   **Then** `npm test` fails

5. **No tests means failure** (R1)
   **Given** no test files exist under `src/`
   **When** `npm test` runs
   **Then** it exits non-zero

6. **Unknown API paths use the error envelope** (R1)
   **Given** the running service
   **When** a client requests an unknown path under `/api`
   **Then** the response is 404 with body `{ "error": { "code": "NOT_FOUND", "message": … } }`

## Constraints

- AD-10: runtime packages in `dependencies`, build and test tools in `devDependencies`, exact versions from the arch spine's Stack table, `"engines": { "node": ">=22.12" }`; the root `tsconfig.json` is not edited.
- AD-1: client builds with Vite to `dist/client`; server and shared build with `tsc -p tsconfig.server.json`; `npm start` runs one Node process.

## Boundaries

- Must not change: the factory's `.sandcastle/` scripts and how they type-check today.
- Must not change: `.github/workflows/ci.yml` (it already runs the scripts; this story makes them exist).

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-task-records/epic-task-records.md, section Requirements (R1)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-1, AD-2, AD-10)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Consistency conventions
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Stack

## Notes

- Decision: 2026-12-01 — standalone setup story kept at the run brief's explicit request and per AD-10; refined headless under the run brief's instruction to refine every story.
- Assumption: the `seed` script may be a stub that exits 0 until story 3 gives it behaviour.
