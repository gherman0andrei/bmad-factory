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

export const config: Config = {
  port: readPort(process.env.PORT),
  logLevel: process.env.LOG_LEVEL || 'info',
};
