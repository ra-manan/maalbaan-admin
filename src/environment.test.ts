import { describe, expect, it } from 'vitest';
import { apiBaseFor, appUrlFor, readEnvironment, supportLink } from './environment';

const stored = (value: string | null) => ({ getItem: () => value });

describe('environment', () => {
  it('is live unless staging was chosen on this browser', () => {
    expect(readEnvironment(stored(null))).toBe('live');
    expect(readEnvironment(stored('staging'))).toBe('staging');
    expect(readEnvironment(stored('anything else'))).toBe('live');
    expect(readEnvironment(null)).toBe('live');
    expect(readEnvironment({ getItem: () => { throw new Error('blocked'); } })).toBe('live');
  });

  it('opens a shop in the web app of the same server', () => {
    expect(appUrlFor('live', undefined, true)).toBe('https://app.maalbaan.com');
    expect(appUrlFor('staging', undefined, true)).toBe('https://staging.app.maalbaan.com');
    expect(appUrlFor('live', undefined, false)).toBe('http://localhost:1420');
    expect(appUrlFor('live', 'http://localhost:9999/', false)).toBe('http://localhost:9999');
    expect(supportLink('https://app.maalbaan.com', 'abc_-123')).toBe('https://app.maalbaan.com/#/support/abc_-123');
  });

  it('picks the API address for the environment', () => {
    expect(apiBaseFor('live', undefined, true)).toBe('https://api.maalbaan.com');
    expect(apiBaseFor('staging', undefined, true)).toBe('https://api-staging.maalbaan.com');
  });

  it('keeps a fixed address and the development proxy as they are', () => {
    expect(apiBaseFor('staging', 'https://example.test', true)).toBe('https://example.test');
    expect(apiBaseFor('staging', undefined, false)).toBe('');
  });
});
