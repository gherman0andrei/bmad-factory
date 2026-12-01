---
title: 'The service builds, boots and passes CI with real tests'
type: chore
ticket: '1'
created: '2026-12-01'
status: built
baseline_revision: '46d18f5ee4ece8afc9ed58213cf1e1b22c99c37a'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The repo has only the factory's `typecheck` script, so `CI / verify` silently skips `test` and `build` (`--if-present`) and no service exists for later stories to build on.

**Approach:** Add the one-process Fastify + React (Vite) service skeleton in the root `package.json` with `typecheck`, `test`, `build`, `start`, `seed`, `dev` scripts, a health route, SPA fallback, the `/api` 404 error envelope, and Vitest tests including one that builds, boots the built entry and checks health.

## Boundaries & Constraints

**Always:** exact versions from the arch spine Stack table (Fastify 5.12.8, @fastify/static 11.0.0, React/react-dom 19.3.1, Vite 8.4.0, @vitejs/plugin-react 6.3.0, Vitest 5.1.2, Zod 4.6.7); runtime packages in `dependencies`, tools in `devDependencies`; `"engines": { "node": ">=22.12" }`; ESM with `.js` relative specifiers in server code; `src/shared` imports nothing from server/client; config read only in `src/server/config.ts`; no `console.log` in server code (Fastify logger).

**Never:** edit root `tsconfig.json`, anything under `.sandcastle/`, or `.github/workflows/*`; add SQLite, migrations, users, tasks or seed data (story 1.3); add shared types/schemas/overdue rule (story 1.2); add a client router, pages, jsdom or Testing Library (story 1.4); add `deploy:dev` (story 1.6); set Vitest `passWithNoTests`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Health | `GET /api/health` | 200, JSON `{ "status": "ok" }` | none |
| Unknown API path | `GET /api/nope`, also `POST /api/x/y` | 404 `{ "error": { "code": "NOT_FOUND", "message": "…" } }` | envelope even when a client dir is configured |
| SPA root | `GET /` with built client | 200 `text/html`, client `index.html` | none |
| SPA deep link | `GET /tasks/abc` | 200, same `index.html` | none |
| Static asset | `GET /assets/<file>` emitted by Vite | 200 with file contents | none |
| No client dir | app built without client dir (tests, dev) | non-`/api` unknown paths → 404 envelope | no crash |

</intent-contract>

## Code Map

- `package.json` -- root ESM package shared with the factory scripts; keep existing `factory:*`, `sandbox:build` scripts and devDeps; replace `typecheck`; add scripts, deps, `engines`; move `zod` to `dependencies` at `4.6.7`.
- `tsconfig.json` -- READ-ONLY; checks `.sandcastle/**/*.mts` only.
- `.github/workflows/ci.yml` -- READ-ONLY; runs `npm ci`, `typecheck`, `test`, `build` with `--if-present` on Node 22.
- `.gitignore` -- already ignores `dist/`, `node_modules/`.
- `_bmad-output/initiative-task-tracker/arch-spine-task-tracker/arch-spine-task-tracker.md` -- AD-1, AD-10, conventions (authoritative).

## Tasks & Acceptance

**Execution:**
- [x] `package.json` -- scripts: `typecheck` = `tsc --noEmit && tsc -p tsconfig.server.json --noEmit && tsc -p tsconfig.client.json`; `test` = `vitest run`; `build` = `vite build && tsc -p tsconfig.server.json`; `start` = `node dist/server/server/main.js`; `seed` = `tsx src/server/seed/run.ts`; `dev` = `concurrently` running `tsx watch src/server/main.ts` and `vite`. Add deps exactly pinned; add `@types/react`, `@types/react-dom`, `concurrently` (latest, exact) to devDeps; `engines`. Run `npm install` to update `package-lock.json`.
- [x] `tsconfig.server.json` -- strict, `module`/`moduleResolution` `nodenext`, `rootDir: src`, `outDir: dist/server`, `types: ["node"]`, include `src/server/**/*.ts`, `src/shared/**/*.ts`.
- [x] `tsconfig.client.json` -- strict, `module: esnext`, `moduleResolution: bundler`, `jsx: react-jsx`, `lib: ["ES2022","DOM","DOM.Iterable"]`, `types: []`, `noEmit`, include `src/client`, `src/shared`.
- [x] `vite.config.ts` -- React plugin; `build.outDir: dist/client`, `emptyOutDir: true`; dev `server.proxy` `/api` → `http://localhost:3000`; Vitest `test.include: ['src/**/*.test.{ts,tsx}']`, node environment.
- [x] `index.html` -- Vite entry with `<div id="root">` and `<script type="module" src="/src/client/main.tsx">`.
- [x] `src/client/main.tsx`, `src/client/App.tsx` -- render a minimal "Task Tracker" shell.
- [x] `src/shared/index.ts` -- placeholder module (e.g. `APP_NAME` constant) so both configs have a shared file; client shell may import it.
- [x] `src/server/config.ts` -- read `PORT` (default 3000) and `LOG_LEVEL` (default `info`) once.
- [x] `src/server/app.ts` -- `buildApp({ clientDir?, logger? })`: registers `GET /api/health`; if `clientDir` given, `@fastify/static` serves it; not-found handler returns the 404 envelope for `/api` and URLs when no client, else `index.html`.
- [x] `src/server/main.ts` -- resolve client dir as `../../client` from `import.meta.url` when it exists; listen on `0.0.0.0:PORT`; close on SIGTERM/SIGINT.
- [x] `src/server/seed/run.ts` -- stub that writes "no seed data yet" to stdout and exits 0.
- [x] `src/server/app.test.ts` -- inject tests for every I/O Matrix row (temp dir with `index.html` and an asset for the SPA rows).
- [x] `src/server/built-service.test.ts` -- runs `npm run build`, spawns `node dist/server/server/main.js` with a free `PORT`, polls `/api/health` until 200 (fail after ~20 s or if the process exits), asserts JSON body and that `GET /` serves HTML; kills the process in `afterAll`; generous timeout.

**Acceptance Criteria:**
- Given a clean checkout after `npm ci`, when `npm run typecheck`, `npm test`, `npm run build` run in turn, then each exits 0.
- Given a type error in turn in `src/server`, `src/client` and a `.sandcastle/*.mts` file, when `npm run typecheck` runs, then it fails each time; with the errors removed it passes and `.sandcastle/` is unchanged.
- Given `npm run build` output, when `npm start` runs, then `GET /api/health` is 200 JSON and `GET /` and `GET /tasks/x` return the built `index.html`.
- Given the built-service test, when the server entry is broken (e.g. throws on start), then `npm test` fails.
- Given all `src/**/*.test.*` files moved away, when `npm test` runs, then it exits non-zero.
- Given the running service, when `GET /api/unknown` is requested, then it returns 404 with the `NOT_FOUND` envelope.

## Implementation Notes

- `concurrently` pinned at 10.0.7, `@types/react` 19.3.3, `@types/react-dom` 19.3.0 (latest on 2026-12-01).
- Not-found handler strips the query string before the `/api` check and treats bare `/api` as API too.
- `@fastify/static` registered with `wildcard: false` so unknown non-file paths reach the not-found handler (SPA fallback).
- `config.ts` rejects a non-integer or out-of-range `PORT` at startup.
- Verified: clean `npm ci` then typecheck/test/build exit 0; `npm start` serves health, `/`, `/tasks/x`, assets and the 404 envelope; no-tests, type errors (server, client, `.sandcastle/lib.mts`) and a throwing entry each make the relevant command fail; `npm run dev` proxies `/api/health` through Vite.
- Review patches: health route moved to `src/server/routes/health.ts` (spine scaffold); SPA fallback limited to GET/HEAD; built-service test builds and boots with `NODE_ENV`/`VITEST*` stripped and a 2 s per-request poll timeout; `PORT` must be a decimal digit string 0–65535 (empty or unset means 3000).
- Note left for story 1.3 (`tickets.py note`): add a Fastify error handler mapping body-parse and thrown errors to the error envelope.

## Plan Change Log

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 9 findings — high 0, medium 1, low 8, false 0, maybe-false 0
- findings:
  - `[low]` `[reject]` No error handler, so non-404 errors on unknown `/api` paths skip the envelope — probed: `text/xml` POST still gets the 404 envelope, and only malformed `application/json` POST gets Fastify's 400 shape. That is rare, and the fix needs a new handler with code-mapping decisions; left as a note on story 1.3, which adds the first body-accepting routes.
  - `[low]` `[patch]` SPA fallback serves index.html for any method — fallback limited to GET/HEAD, other methods get the 404 envelope; tests added.
  - `[low]` `[reject]` Missing static asset returns 200 index.html — no code-splitting or lazy chunks exist yet, so stale-chunk requests do not arise; the fix adds a path branch.
  - `[low]` `[patch]` Health route inline instead of in `src/server/routes/` per the spine scaffold — moved to the `healthRoutes` plugin in `src/server/routes/health.ts`.
  - `[medium]` `[patch]` Built-service test builds/boots under Vitest's `NODE_ENV=test`, so it checks a non-production bundle — build and server now run with `NODE_ENV` and `VITEST*` removed.
  - `[low]` `[patch]` Health poll fetch has no per-request timeout — added `AbortSignal.timeout(2_000)`.
  - `[low]` `[patch]` `readPort` accepts whitespace, `1e3`, `0x10` — now only `/^\d+$/` within 0–65535.
  - `[low]` `[reject]` `vite.config.ts` not covered by typecheck — the story's intent names exactly three configs (server, client, factory) and the fix needs a fourth tsconfig or include outside `rootDir`; Vite fails loudly on a broken config during `npm test`/`build` anyway.
  - `[low]` `[reject]` Test files emitted into `dist/server` — the plan accepted this; nothing loads them, and CI builds from a fresh checkout so stale output cannot build up.

## Design Notes

- Test files under `src/server` are included by `tsconfig.server.json` so they type-check; they are emitted to `dist/server` too, which is harmless (Vitest only collects `src/**`). Do not add a separate build tsconfig.
- `concurrently` is the one unlisted package: it is the smallest portable way to run `tsx watch` and Vite together for `dev` (AD-1).
- Not-found handler sketch:
  ```ts
  app.setNotFoundHandler((req, reply) => {
    if (!clientDir || req.url.startsWith('/api')) {
      return reply.code(404).send({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.url}` } });
    }
    return reply.type('text/html').sendFile('index.html');
  });
  ```

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm test` -- expected: exit 0, app and built-service tests pass
- `npm run build && (PORT=3123 npm start &) && sleep 3 && curl -si localhost:3123/api/health && curl -s localhost:3123/tasks/x | head -3` -- expected: 200 JSON, then HTML; kill the server after
- Temporarily move `src/**/*.test.ts` aside, run `npm test` -- expected: non-zero exit; restore files
- Temporarily add a type error in `src/server`, `src/client`, `.sandcastle/lib.mts` one at a time, run `npm run typecheck` -- expected: non-zero each; revert (`git diff .sandcastle` empty)

## Auto Run Result

Status: built

**Summary:** Added the one-process Fastify + React (Vite) service skeleton. `typecheck` (root, server and client configs), `test` (Vitest, fails with no tests), `build`, `start`, `seed` (stub) and `dev` scripts. `GET /api/health`, SPA fallback to the built `index.html`, a 404 `NOT_FOUND` envelope for unknown `/api` paths, and a test that builds, boots the built entry and checks health.

**Files changed:**
- `package.json`, `package-lock.json` -- scripts; exact-pinned runtime deps (Fastify, @fastify/static, React, Zod) and dev tools; `engines`
- `tsconfig.server.json`, `tsconfig.client.json` -- the two app type-check/build configs (root `tsconfig.json` unchanged)
- `vite.config.ts`, `index.html` -- client build to `dist/client`, dev `/api` proxy, Vitest config
- `src/client/main.tsx`, `src/client/App.tsx` -- minimal client shell
- `src/shared/index.ts` -- `APP_NAME` placeholder
- `src/server/app.ts`, `src/server/routes/health.ts`, `src/server/config.ts`, `src/server/main.ts` -- server, health plugin, config, entry point
- `src/server/seed/run.ts` -- seed stub that exits 0
- `src/server/app.test.ts`, `src/server/built-service.test.ts` -- inject tests for the I/O matrix; built-service boot test
- `_bmad-output/.../story-seeded-tasks-are-stored-and-served-by-the-api.md` -- one note for story 1.3 (error handler)

**Review findings:** 9 total. 5 patched (1 medium, 4 low), 0 deferred, 4 rejected (all low): error handler for body-parse errors (rare; noted for story 1.3); missing assets fall back to HTML (no lazy chunks yet); `vite.config.ts` not type-checked (intent names three configs); test files emitted to `dist` (accepted by plan, harmless).

**Follow-up review recommendation:** false. Patched counts: high 0, medium 1, low 4.

**Verification:**
- `npm run typecheck`, `npm test` (14 tests) and `npm run build` each exit 0.
- `npm start`: `/api/health` returns 200 JSON, `/tasks/x` returns HTML, `POST /tasks/x` and `/api/zz` return the 404 envelope.
- `npm test` with no test files exits 1.
- A type error in server, client and `.sandcastle/lib.mts`, one at a time, fails typecheck each time; `.sandcastle/`, `.github/` and `tsconfig.json` are unchanged.
- The implementer confirmed that a throwing entry makes the built-service test fail, and that `npm run dev` proxies `/api`.

**Residual risks:** `npm test` runs a full build (about 8 s) and overwrites `dist/`. The deploy clause of INV-1 stays unmet until story 1.6.

## Code Review

### 2026-12-01

**Code review complete.** 0 `decision-needed`, 6 `patch`, 22 `defer`, 4 rejected. (Lenses: blind-hunter, edge-case-hunter, verification-gap, intent-alignment; `package-lock.json` excluded from the reviewed diff.)

- [x] [Review][Patch] Not-found handler query-string and `/api`-prefix edges untested [src/server/app.test.ts] — added `/api?x=1`, `/api/nope?x=1` (envelope) and `/apix`, `/api-docs`, `/tasks/abc?x=1` (index.html) cases.
- [x] [Review][Patch] `PORT`/`LOG_LEVEL` parsing untested and untestable (computed at import) [src/server/config.ts] — added `loadConfig(env)`; new `src/server/config.test.ts` covers defaults and rejected inputs.
- [x] [Review][Patch] Graceful SIGTERM shutdown never asserted [src/server/built-service.test.ts] — last test sends SIGTERM and asserts exit code 0, no signal, within 5 s.
- [x] [Review][Patch] Built client assets not verified to be served [src/server/built-service.test.ts] — test fetches every `<script src>` from the built index.html and asserts 200 JavaScript.
- [x] [Review][Patch] `npm run build` in the test has no timeout and blocks the hook timeout [src/server/built-service.test.ts] — `execSync` now has `timeout: 150_000`.
- [x] [Review][Patch] Built-service test boots a hard-coded path, not the `start` script [src/server/built-service.test.ts] — the entry now comes from `package.json` `scripts.start`.
- [x] [Review][Defer] Missing static asset served as 200 index.html [src/server/app.ts] — deferred: low; `index.html` is served `max-age=0` and there are no lazy chunks.
- [x] [Review][Defer] No cache headers for hashed assets [src/server/app.ts] — deferred: low, performance only.
- [x] [Review][Defer] Vite dev proxy hardcodes port 3000 / `localhost` [vite.config.ts] — deferred: low, dev inconvenience.
- [x] [Review][Defer] `PORT=0` accepted [src/server/config.ts] — deferred: low.
- [x] [Review][Defer] `LOG_LEVEL` not validated [src/server/config.ts] — deferred: low; pino fails loudly at boot.
- [x] [Review][Defer] `@types/node` ^26 ahead of Node 22 runtime [package.json] — deferred: pre-existing on main.
- [x] [Review][Defer] Client tsconfig lacks `vite/client` types / `isolatedModules` [tsconfig.client.json] — deferred: low; story 1.4 adds client code.
- [x] [Review][Defer] No `'error'` listener on spawned child [src/server/built-service.test.ts] — deferred: low; test still fails, only with a less clear message.
- [x] [Review][Defer] `dist/server` never cleaned; test files emitted to dist [package.json] — deferred: low; CI builds fresh.
- [x] [Review][Defer] Design Notes not-found sketch is stale (`startsWith('/api')`) [this plan] — deferred: low, doc drift.
- [x] [Review][Defer] `dist/client` without `index.html` gives plain-text 404 [src/server/main.ts] — deferred: low, partial build only.
- [x] [Review][Defer] `sendFile` failure at request time falls to Fastify's text 404 [src/server/app.ts] — deferred: low.
- [x] [Review][Defer] No error handler for body-parse/thrown errors [src/server/app.ts] — deferred: out of scope, noted on story 1.3.
- [x] [Review][Defer] `app.close()` has no forced-exit timeout [src/server/main.ts] — deferred: low; no onClose hooks yet, deploy is story 1.6.
- [x] [Review][Defer] SIGTERM during `listen` can race into exit 1 [src/server/main.ts] — deferred: low.
- [x] [Review][Defer] Free-port TOCTOU in built-service test [src/server/built-service.test.ts] — deferred: low, rare flake.
- [x] [Review][Defer] `npm test` rebuilds `dist/` under a running local server [src/server/built-service.test.ts] — deferred: low.
- [x] [Review][Defer] CI does not require the scripts to exist (`--if-present`) [.github/workflows/ci.yml] — deferred: out of scope; story forbids editing ci.yml.
- [x] [Review][Defer] R2 (typecheck coverage) and R5 (no tests fails) checked by hand only — deferred: low.
- [x] [Review][Defer] Build runs twice in CI (test + build) — deferred: low.
- [x] [Review][Defer] (dup) missing asset → HTML, edge-case-hunter [src/server/app.ts] — deferred: same as above.
- [x] [Review][Defer] (dup) `PORT=0`/`LOG_LEVEL`/proxy PORT from edge-case-hunter and verification-gap — deferred: same as above.

**Rejected**
- `?? ''` fallback after `split('?')[0]` is unused — harmless defensive default.
- `/%61pi`, `//api`, `/API` not treated as API — false: these are not API routes the client calls; routing is case-sensitive.
- GET/HEAD-only SPA fallback narrows "any non-/api path" — deliberate, recorded in the plan; a fix would edit the intent.
- (dup) missing-asset finding counted once above.
