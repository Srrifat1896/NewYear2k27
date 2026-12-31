import { describe, expect, it } from 'vitest';
import {
  countdownUnitsEqual,
  describeCountdown,
  dhakaWallClockToUtcMs,
  formatCountdownValue,
  getCountdown,
  TARGET_MS,
} from './countdown';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('countdown target', () => {
  it('targets 2027-01-01 00:00:00 Asia/Dhaka, which is 2026-12-31T18:00:00Z', () => {
    expect(TARGET_MS).toBe(Date.UTC(2026, 11, 31, 18, 0, 0, 0));
    expect(new Date(TARGET_MS).toISOString()).toBe('2026-12-31T18:00:00.000Z');
  });

  it('converts Dhaka wall-clock times using the fixed UTC+6 offset', () => {
    expect(dhakaWallClockToUtcMs(2027, 0, 1, 0, 0, 0)).toBe(TARGET_MS);
    expect(new Date(dhakaWallClockToUtcMs(2027, 0, 1, 6, 0, 0)).toISOString()).toBe(
      '2027-01-01T00:00:00.000Z',
    );
  });
});

describe('getCountdown around the Dhaka midnight boundary', () => {
  it('reports exactly one day remaining 24 hours before midnight', () => {
    const parts = getCountdown(TARGET_MS - DAY);
    expect(parts).toMatchObject({
      days: 1,
      hours: 0,
      minutes: 0,
      seconds: 0,
      remainingMs: DAY,
      isComplete: false,
    });
  });

  it('reports mixed days/hours/minutes/seconds correctly', () => {
    const remaining = 2 * DAY + 3 * HOUR + 4 * MINUTE + 5 * SECOND;
    expect(getCountdown(TARGET_MS - remaining)).toMatchObject({
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
      remainingMs: remaining,
      isComplete: false,
    });
  });

  it('shows 1 second remaining one second before midnight', () => {
    expect(getCountdown(TARGET_MS - SECOND)).toMatchObject({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 1,
      remainingMs: SECOND,
      isComplete: false,
    });
  });

  it('shows 0 seconds remaining in the final partial second before midnight', () => {
    const parts = getCountdown(TARGET_MS - 400);
    expect(parts).toMatchObject({ seconds: 0, remainingMs: 400, isComplete: false });
    expect(parts.isComplete).toBe(false);
  });

  it('is complete at the exact target instant', () => {
    expect(getCountdown(TARGET_MS)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      remainingMs: 0,
      isComplete: true,
    });
  });

  it('never goes negative after midnight', () => {
    for (const offset of [1, 500, SECOND, MINUTE, HOUR, DAY, 400 * DAY]) {
      const parts = getCountdown(TARGET_MS + offset);
      expect(parts).toEqual({
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        remainingMs: 0,
        isComplete: true,
      });
      expect(parts.days).toBeGreaterThanOrEqual(0);
      expect(parts.hours).toBeGreaterThanOrEqual(0);
      expect(parts.minutes).toBeGreaterThanOrEqual(0);
      expect(parts.seconds).toBeGreaterThanOrEqual(0);
    }
  });

  it('floors partial seconds instead of rounding up', () => {
    expect(getCountdown(TARGET_MS - 1999).seconds).toBe(1);
    expect(getCountdown(TARGET_MS - 2000).seconds).toBe(2);
  });

  it('supports a custom target while keeping the same clamping rules', () => {
    const target = 10_000;
    expect(getCountdown(4_500, target)).toMatchObject({ seconds: 5, isComplete: false });
    expect(getCountdown(11_000, target)).toMatchObject({ seconds: 0, isComplete: true });
  });
});

describe('countdown formatting helpers', () => {
  it('pads values to at least two digits and clamps negatives', () => {
    expect(formatCountdownValue(0)).toBe('00');
    expect(formatCountdownValue(7)).toBe('07');
    expect(formatCountdownValue(42)).toBe('42');
    expect(formatCountdownValue(365)).toBe('365');
    expect(formatCountdownValue(-3)).toBe('00');
    expect(formatCountdownValue(9.8)).toBe('09');
  });

  it('compares displayed units', () => {
    const a = getCountdown(TARGET_MS - 4900);
    const b = getCountdown(TARGET_MS - 4200);
    const c = getCountdown(TARGET_MS - 3100);
    expect(countdownUnitsEqual(a, b)).toBe(true);
    expect(countdownUnitsEqual(a, c)).toBe(false);
  });

  it('builds a readable screen-reader summary', () => {
    expect(
      describeCountdown({ days: 1, hours: 2, minutes: 3, seconds: 1, remainingMs: 1, isComplete: false }),
    ).toBe('1 day, 2 hours, 3 minutes, 1 second until New Year 2027 in Dhaka.');
    expect(describeCountdown(getCountdown(TARGET_MS))).toBe(
      'Happy New Year 2027! Midnight has arrived in Dhaka.',
    );
  });
});
