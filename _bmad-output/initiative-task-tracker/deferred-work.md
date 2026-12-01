# Deferred work

## Deferred from: code review of story-the-service-builds-boots-and-passes-ci-with-real-tests-plan (2026-12-01)

- Missing static assets (e.g. `/assets/old-hash.js`) fall back to 200 `index.html` instead of a 404 (`src/server/app.ts`).
- No long-lived `Cache-Control` for hashed `/assets/*`; `index.html` relies on @fastify/static's `max-age=0` default.
- Vite dev proxy hardcodes `http://localhost:3000`; `PORT` override in dev breaks `/api` proxying (`vite.config.ts`).
- `readPort` accepts `PORT=0` (random ephemeral port) (`src/server/config.ts`).
- `LOG_LEVEL` is not validated in config; an unknown level crashes in Fastify construction (`src/server/config.ts`).
- `@types/node` ^26 is ahead of the Node 22 runtime CI uses (pre-existing, `package.json`).
- `tsconfig.client.json` lacks `vite/client` types and `isolatedModules` (needed once story 1.4 uses `import.meta.env` / asset imports).
- Built-service test registers no `'error'` listener on the spawned child.
- `dist/server` is never cleaned by `build`; test files are emitted to `dist/server`.
- Plan Design Notes not-found sketch (`req.url.startsWith('/api')`) is stale versus the shipped handler.
- `dist/client` present without `index.html`, or `sendFile` failing, yields Fastify's plain-text 404.
- No Fastify error handler mapping body-parse/thrown errors to the error envelope (already noted on story 1.3).
- `app.close()` on SIGTERM has no forced-exit timeout; SIGTERM during `listen` can race to exit 1 (`src/server/main.ts`).
- Free-port TOCTOU in the built-service test; `npm test` rebuilds `dist/` under a running local server.
- CI's `--if-present` lets a removed script be silently skipped (story forbids editing `ci.yml`).
- R2 (typecheck covers three configs) and R5 (no tests fails) are verified by hand only.
