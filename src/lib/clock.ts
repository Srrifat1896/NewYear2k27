import { TARGET_MS } from './countdown';

export interface TimeTravelConfig {
  /** Added to the real clock so testers can simulate any moment around midnight. */
  offsetMs: number;
  /** Short human-readable description for the development badge. */
  label: string;
  simulatedStartMs: number;
}

const TIME_TRAVEL_BUILD_FLAG = import.meta.env.VITE_ENABLE_TIME_TRAVEL === 'true';

/** Time travel is available in dev, or in a build that explicitly opts in. */
export function isTimeTravelEnabled(isDev = import.meta.env.DEV, flag = TIME_TRAVEL_BUILD_FLAG): boolean {
  return isDev || flag;
}

/**
 * Resolves the test clock from URL parameters.
 * - `?testIn=15`  → 15 seconds before midnight (negative values are after midnight)
 * - `?testDate=2026-12-31T17:59:50Z` → an absolute ISO instant
 *
 * `testIn` wins when both are present. Invalid values are ignored.
 */
export function resolveTimeTravel(
  search: string,
  realNowMs: number,
  enabled: boolean,
  targetMs: number = TARGET_MS,
): TimeTravelConfig | null {
  if (!enabled) return null;

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return null;
  }

  const relative = params.get('testIn');
  if (relative !== null && relative.trim() !== '') {
    const seconds = Number(relative);
    // Keep the simulated clock within one year of the target instant.
    if (Number.isFinite(seconds) && Math.abs(seconds) <= 31_622_400) {
      const simulatedStartMs = targetMs - seconds * 1000;
      return {
        offsetMs: simulatedStartMs - realNowMs,
        simulatedStartMs,
        label:
          seconds === 0
            ? 'start: midnight'
            : `start: ${Math.abs(seconds)}s ${seconds > 0 ? 'before' : 'after'} midnight`,
      };
    }
  }

  const absolute = params.get('testDate');
  if (absolute !== null && absolute.trim() !== '') {
    const parsed = Date.parse(absolute);
    if (Number.isFinite(parsed)) {
      return {
        offsetMs: parsed - realNowMs,
        simulatedStartMs: parsed,
        label: `start: ${new Date(parsed).toISOString().replace('T', ' ').replace('.000Z', ' UTC')}`,
      };
    }
  }

  return null;
}

let initialized = false;
let timeTravel: TimeTravelConfig | null = null;
let anchorRealMs = 0;

function initClock(): void {
  initialized = true;
  if (typeof window === 'undefined') return;

  anchorRealMs = Date.now();
  timeTravel = resolveTimeTravel(window.location.search, anchorRealMs, isTimeTravelEnabled());
}

/**
 * The single source of "now" for the countdown. With time travel enabled, the
 * simulated clock starts at the requested instant and keeps ticking in real time.
 */
export function nowMs(): number {
  if (!initialized) initClock();
  const realNow = Date.now();
  if (!timeTravel) return realNow;
  return anchorRealMs + timeTravel.offsetMs + (realNow - anchorRealMs);
}

export function getTimeTravelInfo(): TimeTravelConfig | null {
  if (!initialized) initClock();
  return timeTravel;
}
