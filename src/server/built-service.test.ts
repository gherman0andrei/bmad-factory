import { type ChildProcess, execSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const BOOT_TIMEOUT_MS = 20_000;
const BUILD_TIMEOUT_MS = 150_000;

/**
 * Boot through the same command `npm start` runs, so the test fails if the
 * start script drifts from the build output. Expects `node <entry> [args]`.
 */
function startCommand(): string[] {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  const start = pkg.scripts?.start ?? '';
  const [bin, ...args] = start.trim().split(/\s+/);
  if (bin !== 'node' || args.length === 0) {
    throw new Error(`Expected "start" to be "node <entry>", got ${JSON.stringify(start)}`);
  }
  return args;
}

/** Production-like env: drop Vitest's NODE_ENV and VITEST* variables. */
function productionEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.NODE_ENV;
  for (const key of Object.keys(env)) {
    if (key.startsWith('VITEST')) delete env[key];
  }
  return { ...env, ...extra };
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const address = srv.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

describe('built service', () => {
  let child: ChildProcess | undefined;
  let baseUrl = '';
  let output = '';
  let exitInfo: Promise<{ code: number | null; signal: NodeJS.Signals | null }> | undefined;

  beforeAll(async () => {
    // execSync blocks the event loop, so Vitest's hook timeout cannot interrupt a hung build.
    execSync('npm run build', {
      cwd: repoRoot,
      stdio: 'pipe',
      env: productionEnv(),
      timeout: BUILD_TIMEOUT_MS,
    });

    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, startCommand(), {
      cwd: repoRoot,
      env: productionEnv({ PORT: String(port), LOG_LEVEL: 'warn' }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout?.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr?.on('data', (chunk: Buffer) => (output += chunk.toString()));

    let exited: string | undefined;
    exitInfo = new Promise((resolve) => {
      child!.once('exit', (code, signal) => {
        exited = `exited (code ${code}, signal ${signal})`;
        resolve({ code, signal });
      });
    });

    const deadline = Date.now() + BOOT_TIMEOUT_MS;
    for (;;) {
      if (exited) throw new Error(`Server ${exited} before becoming healthy:\n${output}`);
      if (Date.now() > deadline) {
        throw new Error(`Server not healthy within ${BOOT_TIMEOUT_MS} ms:\n${output}`);
      }
      try {
        const res = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(2_000) });
        if (res.status === 200) return;
      } catch {
        // not listening yet
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }, 180_000);

  afterAll(async () => {
    // Safety net only: the last test shuts the server down and asserts on it.
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await Promise.race([exitInfo, new Promise((r) => setTimeout(r, 5_000))]);
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  });

  it('GET /api/health returns 200 { status: "ok" }', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/application\/json/);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('GET / and a deep link serve the built index.html', async () => {
    for (const path of ['/', '/tasks/x']) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toMatch(/text\/html/);
      expect(await res.text()).toContain('<div id="root"></div>');
    }
  });

  it('GET /api/unknown returns the 404 envelope', async () => {
    const res = await fetch(`${baseUrl}/api/unknown`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: 'NOT_FOUND', message: expect.any(String) },
    });
  });

  it('the built index.html references assets the server serves', async () => {
    const html = await (await fetch(`${baseUrl}/`)).text();
    const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]!);
    expect(srcs.length).toBeGreaterThan(0);
    for (const src of srcs) {
      const res = await fetch(new URL(src, baseUrl));
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toMatch(/javascript/);
      // Read the body so no in-flight response keeps app.close() waiting.
      expect((await res.text()).length).toBeGreaterThan(0);
    }
  });

  // Keep last: it stops the server.
  it('SIGTERM shuts the server down gracefully with exit code 0', async () => {
    child!.kill('SIGTERM');
    const result = await Promise.race([
      exitInfo!,
      new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), 5_000)),
    ]);
    expect(result).toEqual({ code: 0, signal: null });
  });
});
