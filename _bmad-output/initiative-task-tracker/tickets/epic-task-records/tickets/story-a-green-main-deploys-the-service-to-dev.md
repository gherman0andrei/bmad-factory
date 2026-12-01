---
id: 6
type: story
title: "A green main deploys the service to dev"
parent: epic-task-records
covers: [R7]
after: [3, 4]
refined: true
hitl: true
risk: medium
---

# A green main deploys the service to dev

## Description

A green main deploys the service to the dev environment with no manual step, and a missing script or failed deploy turns the run red. A person chooses the dev target and puts its credentials in the GitHub dev environment first.

Until this merges, INV-1's deploy clause is knowingly unmet: CI is green but nothing is deployed (arch Structural seed and operations). Person steps: the repository owner answers AQ-1 and AQ-3 (target, persistent storage, network exposure, container or plain Node) and stores the target's credentials as secrets in the GitHub `dev` environment.

## Requirements

1. **A green main deploys** (R7)
   **Given** the dev target and its credentials set up in the GitHub `dev` environment
   **When** a commit lands on `main` and `CI / verify` is green
   **Then** `deploy-dev.yml` runs `npm run deploy:dev` and the run is green
   **And** `GET /api/health` on the dev URL returns 200 afterwards

2. **A missing script fails the run** (R7)
   **Given** `deploy-dev.yml` after this story
   **When** the `deploy:dev` script is absent or exits non-zero
   **Then** the deploy run fails; `deploy-dev.yml` has no silent-skip branch and no `--if-present` on any step, so a missing `build` or `deploy:dev` script also fails it

3. **Data survives a redeploy** (R7)
   **Given** a task created on dev through the API
   **When** the next green `main` redeploys
   **Then** `GET /api/tasks/<its id>` on dev still returns it, and no seed tasks were added again

4. **A fresh dev instance is seeded** (R7)
   **Given** an empty `DATA_DIR` on the dev target
   **When** the first deploy finishes
   **Then** `GET /api/tasks` on dev returns the seed tasks

5. **Runtime dependencies install on the target** (R7)
   **Given** the deploy run's steps
   **When** they are read
   **Then** the target installs its own runtime dependencies (`npm ci --omit=dev` on the host or in the image) and nothing copies `node_modules` from the CI runner

6. **Dev is not public** (R7)
   **Given** the dev URL
   **When** it is requested from outside the network the repository owner named in AQ-1
   **Then** it is not reachable

## Constraints

- INV-7 / AD-9: no auth; exposure is controlled at the deploy target. No secrets in the repository; credentials come only from the GitHub `dev` environment.
- AD-5: `DATA_DIR` on persistent storage; `ALLOW_SEED_RESET` is never set on dev.

## Boundaries

- Must not change: `ci.yml` and the `CI / verify` scripts from story 1.

## References

- parent — _bmad-output/initiative-task-tracker/tickets/epic-task-records/epic-task-records.md, section Requirements (R7)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Structural seed and operations
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md (AD-1, AD-5, AD-10)
- architecture — _bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md, section Open questions (AQ-1, AQ-3)

## Notes

- Unknown: AQ-1 / AQ-3 / PRD OQ-5 — where dev runs, whether it gives persistent storage for `DATA_DIR`, whether it is reachable only inside the company network, and whether it needs a container image. Gates this story through the entry's `unknown`.
- Assumption: criterion 6 is checked by the repository owner, since CI cannot test reachability from outside the network.
