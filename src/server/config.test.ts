import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('defaults PORT to 3000 and LOG_LEVEL to info', () => {
    expect(loadConfig({})).toEqual({ port: 3000, logLevel: 'info' });
    expect(loadConfig({ PORT: '', LOG_LEVEL: '' })).toEqual({ port: 3000, logLevel: 'info' });
  });

  it('reads a decimal PORT and LOG_LEVEL', () => {
    expect(loadConfig({ PORT: '4123', LOG_LEVEL: 'warn' })).toEqual({ port: 4123, logLevel: 'warn' });
    expect(loadConfig({ PORT: '0' }).port).toBe(0);
    expect(loadConfig({ PORT: '65535' }).port).toBe(65535);
  });

  it.each([' 3000', '3000 ', '1e3', '0x10', '-1', '3000.5', 'abc', '65536'])(
    'rejects PORT=%j',
    (value) => {
      expect(() => loadConfig({ PORT: value })).toThrow(/Invalid PORT/);
    },
  );
});
