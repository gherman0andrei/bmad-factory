/** Process configuration. The only module that reads environment variables. */
export interface Config {
  port: number;
  logLevel: string;
}

function readPort(value: string | undefined): number {
  if (value === undefined || value === '') return 3000;
  const port = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!(port >= 0 && port <= 65535)) {
    throw new Error(`Invalid PORT: ${value}`);
  }
  return port;
}

/** Builds the config from an environment object (exported for tests). */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  return {
    port: readPort(env.PORT),
    logLevel: env.LOG_LEVEL || 'info',
  };
}

export const config: Config = loadConfig(process.env);
