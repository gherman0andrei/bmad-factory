import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';

const INDEX_HTML = '<!doctype html><html><body><div id="root"></div></body></html>';
const ASSET_JS = 'console.info("asset");';

function expectNotFoundEnvelope(res: { statusCode: number; json: () => unknown }) {
  expect(res.statusCode).toBe(404);
  expect(res.json()).toEqual({
    error: { code: 'NOT_FOUND', message: expect.any(String) },
  });
}

describe('buildApp without a client dir', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health returns 200 { status: "ok" }', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('GET /api/nope returns the 404 envelope', async () => {
    expectNotFoundEnvelope(await app.inject({ method: 'GET', url: '/api/nope' }));
  });

  it('POST /api/x/y returns the 404 envelope', async () => {
    expectNotFoundEnvelope(await app.inject({ method: 'POST', url: '/api/x/y' }));
  });

  it('non-/api unknown paths return the 404 envelope', async () => {
    expectNotFoundEnvelope(await app.inject({ method: 'GET', url: '/' }));
    expectNotFoundEnvelope(await app.inject({ method: 'GET', url: '/tasks/abc' }));
  });
});

describe('buildApp with a client dir', () => {
  let app: FastifyInstance;
  let clientDir: string;

  beforeAll(async () => {
    clientDir = mkdtempSync(join(tmpdir(), 'task-tracker-client-'));
    writeFileSync(join(clientDir, 'index.html'), INDEX_HTML);
    mkdirSync(join(clientDir, 'assets'));
    writeFileSync(join(clientDir, 'assets', 'index-abc123.js'), ASSET_JS);
    app = await buildApp({ clientDir });
  });

  afterAll(async () => {
    await app.close();
    rmSync(clientDir, { recursive: true, force: true });
  });

  it('GET /api/health still returns 200 JSON', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('GET / serves index.html', async () => {
    const res = await app.inject({ method: 'GET', url: '/' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.body).toBe(INDEX_HTML);
  });

  it('GET /tasks/abc (deep link) serves index.html', async () => {
    const res = await app.inject({ method: 'GET', url: '/tasks/abc' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.body).toBe(INDEX_HTML);
  });

  it('GET /assets/<file> serves the asset', async () => {
    const res = await app.inject({ method: 'GET', url: '/assets/index-abc123.js' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe(ASSET_JS);
  });

  it('non-GET/HEAD methods on unknown non-/api paths return the 404 envelope', async () => {
    expectNotFoundEnvelope(await app.inject({ method: 'POST', url: '/tasks/abc' }));
    expectNotFoundEnvelope(await app.inject({ method: 'DELETE', url: '/' }));
  });

  it('HEAD on a deep link falls back to index.html', async () => {
    const res = await app.inject({ method: 'HEAD', url: '/tasks/abc' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
  });

  it('unknown /api paths keep the 404 envelope', async () => {
    expectNotFoundEnvelope(await app.inject({ method: 'GET', url: '/api/nope' }));
    expectNotFoundEnvelope(await app.inject({ method: 'POST', url: '/api/x/y' }));
    expectNotFoundEnvelope(await app.inject({ method: 'GET', url: '/api' }));
  });

  it('unknown /api paths with a query string keep the 404 envelope', async () => {
    expectNotFoundEnvelope(await app.inject({ method: 'GET', url: '/api?x=1' }));
    expectNotFoundEnvelope(await app.inject({ method: 'GET', url: '/api/nope?x=1' }));
  });

  it('paths that only start with the letters "api" fall back to index.html', async () => {
    for (const url of ['/apix', '/api-docs', '/tasks/abc?x=1']) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.statusCode).toBe(200);
      expect(res.body).toBe(INDEX_HTML);
    }
  });
});
