import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { config } from './config.js';

// Built layout: dist/server/server/main.js -> dist/client
const clientDir = fileURLToPath(new URL('../../client', import.meta.url));

const app = await buildApp({
  clientDir: existsSync(clientDir) ? clientDir : undefined,
  logger: { level: config.logLevel },
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    app.log.info({ signal }, 'shutting down');
    app.close().then(
      () => process.exit(0),
      (err: unknown) => {
        app.log.error(err, 'error during shutdown');
        process.exit(1);
      },
    );
  });
}

try {
  await app.listen({ host: '0.0.0.0', port: config.port });
} catch (err) {
  app.log.error(err, 'failed to start');
  process.exit(1);
}
