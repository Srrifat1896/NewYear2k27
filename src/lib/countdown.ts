export const TARGET_YEAR = 2027;
export const TARGET_LABEL = 'January 1, 2027 · 00:00';
export const DHAKA_TIME_ZONE = 'Asia/Dhaka';

/**
 * Bangladesh observes a single UTC+06:00 offset with no daylight saving time.
 * Keeping the conversion explicit makes the target instant unambiguous in every
 * visitor's local timezone.
 */
const DHAKA_OFFSET_HOURS = 6;
const MS_PER_SECOND = 1000;

/** Converts a Dhaka wall-clock date/time to its UTC instant. */
export function dhakaWallClockToUtcMs(
  year: number,
  monthIndex: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number {
  return Date.UTC(year, monthIndex, day, hour - DHAKA_OFFSET_HOURS, minute, second);
}

/** 2027-01-01 00:00:00 Asia/Dhaka === 2026-12-31 18:00:00 UTC. */
export const TARGET_MS = dhakaWallClockToUtcMs(TARGET_YEAR, 0, 1, 0, 0, 0);

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** Milliseconds remaining, clamped at zero. */
  remainingMs: number;
  /** True once the Dhaka midnight instant has been reached or passed. */
  isComplete: boolean;
}

/** Pure countdown calculation. Values are always whole, non-negative numbers. */
export function getCountdown(nowMs: number, targetMs: number = TARGET_MS): CountdownParts {
  const remainingMs = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(remainingMs / MS_PER_SECOND);

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    remainingMs,
    isComplete: remainingMs <= 0,
  };
}

export interface CountdownUnits {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** 3, 2, 1, 0 style pad, with a sensible minimum width for multi-digit values. */
export function formatCountdownValue(value: number, minWidth = 2): string {
  return String(Math.max(0, Math.trunc(value))).padStart(minWidth, '0');
}

export function countdownUnitsEqual(a: CountdownUnits, b: CountdownUnits): boolean {
  return (
    a.days === b.days &&
    a.hours === b.hours &&
    a.minutes === b.minutes &&
    a.seconds === b.seconds
  );
}

/** Human readable clock in Dhaka, useful for labels and debugging. */
export function formatDhakaDateTime(instantMs: number, includeTime = true): string {
  const date = new Date(instantMs);
  const options: Intl.DateTimeFormatOptions = {
    timeZone: DHAKA_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  };

  return new Intl.DateTimeFormat('en-GB', options).format(date).replace(',', ' ·');
}

/** A screen-reader friendly summary of the remaining time. */
export function describeCountdown(parts: CountdownParts): string {
  if (parts.isComplete) {
    return 'Happy New Year 2027! Midnight has arrived in Dhaka.';
  }

  const segments = [
    `${parts.days} ${parts.days === 1 ? 'day' : 'days'}`,
    `${parts.hours} ${parts.hours === 1 ? 'hour' : 'hours'}`,
    `${parts.minutes} ${parts.minutes === 1 ? 'minute' : 'minutes'}`,
    `${parts.seconds} ${parts.seconds === 1 ? 'second' : 'seconds'}`,
  ];

  return `${segments.join(', ')} until New Year 2027 in Dhaka.`;
}
