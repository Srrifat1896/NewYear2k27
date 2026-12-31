import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { nowMs } from '../lib/clock';
import {
  countdownUnitsEqual,
  describeCountdown,
  formatCountdownValue,
  getCountdown,
  type CountdownParts,
} from '../lib/countdown';
import { SparkleIcon } from './Icons';

interface CountdownProps {
  /** Fired once when the Dhaka midnight instant is reached (or on load after it). */
  onMidnight: () => void;
}

const UNITS: Array<{ key: 'days' | 'hours' | 'minutes' | 'seconds'; label: string; aria: string }> = [
  { key: 'days', label: 'Days', aria: 'days' },
  { key: 'hours', label: 'Hours', aria: 'hours' },
  { key: 'minutes', label: 'Minutes', aria: 'minutes' },
  { key: 'seconds', label: 'Seconds', aria: 'seconds' },
];

export function Countdown({ onMidnight }: CountdownProps) {
  const [parts, setParts] = useState<CountdownParts>(() => getCountdown(nowMs()));
  const notifiedRef = useRef(false);

  // Tick on real second boundaries, recalculating from the actual clock every
  // time so throttled tabs, sleep and timezone changes can never drift.
  useEffect(() => {
    let timer: number | undefined;
    let disposed = false;

    const schedule = () => {
      if (disposed) return;
      const next = getCountdown(nowMs());
      setParts((previous) =>
        previous.isComplete === next.isComplete && countdownUnitsEqual(previous, next) ? previous : next,
      );
      if (next.isComplete) return;

      const msIntoSecond = next.remainingMs % 1000;
      const delay = Math.max(35, (msIntoSecond === 0 ? 1000 : msIntoSecond) + 22);
      timer = window.setTimeout(schedule, delay);
    };

    const handleVisibility = () => {
      if (document.hidden) return;
      if (timer !== undefined) window.clearTimeout(timer);
      schedule();
    };

    schedule();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      disposed = true;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!parts.isComplete || notifiedRef.current) return;
    notifiedRef.current = true;
    onMidnight();
  }, [parts.isComplete, onMidnight]);

  return (
    <div className="countdown-stage">
      <AnimatePresence mode="wait" initial={false}>
        {parts.isComplete ? (
          <motion.div
            key="midnight"
            className="midnight-card"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, scale: 0.94, y: 16, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.97, filter: 'blur(6px)' }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="midnight-card__eyebrow">
              <SparkleIcon className="size-3.5" />
              Midnight in Dhaka
              <SparkleIcon className="size-3.5" />
            </p>
            <p className="midnight-card__line">Happy New Year</p>
            <p className="midnight-card__year" aria-label="2027">
              2027
            </p>
            <p className="midnight-card__copy">The clock has struck twelve. Let the celebration begin.</p>
          </motion.div>
        ) : (
          <motion.div
            key="countdown"
            className="countdown"
            role="timer"
            aria-label={describeCountdown(parts)}
            exit={{ opacity: 0, scale: 0.96, filter: 'blur(6px)' }}
            transition={{ duration: 0.3, ease: 'easeIn' }}
          >
            <div className="countdown-meta" aria-hidden="true">
              <span className="countdown-meta__item">
                <span className="live-dot" />
                Midnight in Dhaka
              </span>
              <span className="countdown-meta__rule" />
              <span>01 Jan 2027 · GMT+6</span>
            </div>

            <div className="countdown-grid" aria-hidden="true">
              {UNITS.map((unit, index) => {
                const value = parts[unit.key];
                const formatted = formatCountdownValue(value);
                return (
                  <div className="countdown-cell" key={unit.key}>
                    <span className="countdown-value">
                      <motion.span
                        key={formatted}
                        initial={{ opacity: 0.25, y: -7 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {formatted}
                      </motion.span>
                    </span>
                    <span className="countdown-label">{unit.label}</span>
                    {index < UNITS.length - 1 ? (
                      <span className="countdown-colon" aria-hidden="true">
                        :
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
