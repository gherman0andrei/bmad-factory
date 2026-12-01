import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { healthRoutes } from './routes/health.js';

export interface BuildAppOptions {
  /** Absolute path to the built client (Vite output). Omit to serve the API only. */
  clientDir?: string;
  logger?: FastifyServerOptions['logger'];
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const { clientDir, logger = false } = options;
  const app = Fastify({ logger });

  await app.register(healthRoutes);

  if (clientDir) {
    await app.register(fastifyStatic, { root: clientDir, wildcard: false });
  }

  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split('?')[0] ?? '';
    const isApi = path === '/api' || path.startsWith('/api/');
    const isPageRequest = request.method === 'GET' || request.method === 'HEAD';
    if (!clientDir || isApi || !isPageRequest) {
      return reply.code(404).send({
        error: { code: 'NOT_FOUND', message: `No route for ${request.method} ${path}` },
      });
    }
    return reply.type('text/html').sendFile('index.html');
  });

  return app;
}
