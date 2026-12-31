import { describe, expect, it } from 'vitest';
import { isTimeTravelEnabled, resolveTimeTravel } from './clock';
import { TARGET_MS } from './countdown';

const REAL_NOW = Date.UTC(2026, 5, 1, 12, 0, 0);

describe('time travel enablement', () => {
  it('is enabled in development builds', () => {
    expect(isTimeTravelEnabled(true, false)).toBe(true);
  });

  it('is disabled in production unless the build flag opts in', () => {
    expect(isTimeTravelEnabled(false, false)).toBe(false);
    expect(isTimeTravelEnabled(false, true)).toBe(true);
  });
});

describe('resolveTimeTravel', () => {
  it('returns null when time travel is disabled, even for valid params', () => {
    expect(resolveTimeTravel('?testIn=10', REAL_NOW, false)).toBeNull();
    expect(resolveTimeTravel('?testDate=2026-12-31T17:59:50Z', REAL_NOW, false)).toBeNull();
  });

  it('returns null when no test parameter is present', () => {
    expect(resolveTimeTravel('', REAL_NOW, true)).toBeNull();
    expect(resolveTimeTravel('?to=Ayesha&template=golden', REAL_NOW, true)).toBeNull();
  });

  it('resolves positive testIn as seconds before midnight', () => {
    const result = resolveTimeTravel('?testIn=8', REAL_NOW, true);
    expect(result).not.toBeNull();
    expect(result?.simulatedStartMs).toBe(TARGET_MS - 8000);
    expect(result?.offsetMs).toBe(TARGET_MS - 8000 - REAL_NOW);
    expect(result?.label).toBe('start: 8s before midnight');
  });

  it('resolves negative testIn as seconds after midnight', () => {
    const result = resolveTimeTravel('?testIn=-10', REAL_NOW, true);
    expect(result?.simulatedStartMs).toBe(TARGET_MS + 10_000);
    expect(result?.label).toBe('start: 10s after midnight');
  });

  it('resolves testIn=0 to midnight exactly', () => {
    const result = resolveTimeTravel('?testIn=0', REAL_NOW, true);
    expect(result?.simulatedStartMs).toBe(TARGET_MS);
    expect(result?.label).toBe('start: midnight');
  });

  it('ignores malformed or out-of-range relative values', () => {
    expect(resolveTimeTravel('?testIn=abc', REAL_NOW, true)).toBeNull();
    expect(resolveTimeTravel('?testIn=', REAL_NOW, true)).toBeNull();
    expect(resolveTimeTravel('?testIn=Infinity', REAL_NOW, true)).toBeNull();
    expect(resolveTimeTravel('?testIn=999999999', REAL_NOW, true)).toBeNull();
  });

  it('resolves an absolute ISO testDate', () => {
    const result = resolveTimeTravel(
      '?testDate=2026-12-31T17%3A59%3A50Z',
      REAL_NOW,
      true,
    );
    expect(result?.simulatedStartMs).toBe(Date.UTC(2026, 11, 31, 17, 59, 50));
    expect(result?.offsetMs).toBe(Date.UTC(2026, 11, 31, 17, 59, 50) - REAL_NOW);
  });

  it('ignores invalid testDate values', () => {
    expect(resolveTimeTravel('?testDate=not-a-date', REAL_NOW, true)).toBeNull();
  });

  it('gives testIn precedence over testDate when both are valid', () => {
    const result = resolveTimeTravel(
      '?testDate=2026-12-31T17:59:50Z&testIn=30',
      REAL_NOW,
      true,
    );
    expect(result?.simulatedStartMs).toBe(TARGET_MS - 30_000);
  });

  it('falls back to testDate when testIn is invalid', () => {
    const result = resolveTimeTravel(
      '?testDate=2026-12-31T17:59:50Z&testIn=nope',
      REAL_NOW,
      true,
    );
    expect(result?.simulatedStartMs).toBe(Date.UTC(2026, 11, 31, 17, 59, 50));
  });
});
