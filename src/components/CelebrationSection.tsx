import { motion } from 'framer-motion';
import { useRef, type KeyboardEvent } from 'react';
import type { Intensity } from '../engine/fireworks';
import { cn } from '../lib/cn';
import {
  BurstIcon,
  ConfettiIcon,
  PauseIcon,
  PlayIcon,
  SparkleIcon,
  SparklesIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from './Icons';
import { SectionHeading } from './SectionHeading';

interface CelebrationSectionProps {
  paused: boolean;
  soundOn: boolean;
  intensity: Intensity;
  celebrationMode: boolean;
  reducedMotion: boolean;
  onIntensityChange: (intensity: Intensity) => void;
  onToggleCelebration: () => void;
  onLaunchRandom: () => void;
  onConfettiBurst: () => void;
  onTogglePause: () => void;
  onToggleSound: () => void;
}

const INTENSITIES: Array<{
  id: Intensity;
  name: string;
  hint: string;
  bars: number;
}> = [
  { id: 'gentle', name: 'Gentle', hint: 'Slow & dreamy', bars: 1 },
  { id: 'festive', name: 'Festive', hint: 'Bright & buoyant', bars: 2 },
  { id: 'spectacular', name: 'Spectacular', hint: 'Big & bold', bars: 3 },
];

const PATTERNS = [
  { name: 'Chrysanthemum', color: '#ff8fc7' },
  { name: 'Willow', color: '#ffd166' },
  { name: 'Ring', color: '#7de8ff' },
  { name: 'Circular', color: '#b39bff' },
  { name: 'Multicolor', color: '#ff9a6b' },
] as const;

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function IntensitySelector({
  value,
  onChange,
}: {
  value: Intensity;
  onChange: (intensity: Intensity) => void;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % INTENSITIES.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + INTENSITIES.length) % INTENSITIES.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = INTENSITIES.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    onChange(INTENSITIES[nextIndex].id);
    refs.current[nextIndex]?.focus();
  };

  return (
    <div className="intensity-grid" role="radiogroup" aria-label="Firework launch intensity">
      {INTENSITIES.map((item, index) => {
        const selected = value === item.id;
        return (
          <button
            key={item.id}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className={cn('intensity-option', selected && 'is-selected')}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <span className="intensity-bars" aria-hidden="true">
              {[0, 1, 2].map((bar) => (
                <span key={bar} className={cn('intensity-bars__bar', bar < item.bars && 'is-on')} />
              ))}
            </span>
            <span className="intensity-option__text">
              <span className="intensity-option__name">{item.name}</span>
              <span className="intensity-option__hint">{item.hint}</span>
            </span>
            {selected ? <SparkleIcon className="intensity-option__spark" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function CelebrationSection({
  paused,
  soundOn,
  intensity,
  celebrationMode,
  reducedMotion,
  onIntensityChange,
  onToggleCelebration,
  onLaunchRandom,
  onConfettiBurst,
  onTogglePause,
  onToggleSound,
}: CelebrationSectionProps) {
  const statusText = paused
    ? 'Paused — holding the moment'
    : reducedMotion
      ? 'Reduced motion — manual launches only'
      : celebrationMode
        ? 'Nonstop celebration in progress'
        : 'Live · auto-launching fireworks';

  return (
    <section id="celebrate" className="section celebration-section" aria-labelledby="celebrate-title">
      <div className="section-inner">
        <div className="celebration-head">
          <SectionHeading
            id="celebrate-title"
            eyebrow="The celebration"
            title={
              <>
                Make the sky <em>yours.</em>
              </>
            }
            copy="Every bloom is generated live on Canvas — no videos, no GIFs. Tap any open sky to launch a firework exactly where you touch, or take the controls below."
          />

          <motion.div
            className="pattern-card glass-lite"
            data-no-firework
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.7, delay: 0.15, ease: EASE }}
          >
            <p className="pattern-card__label">Five signature blooms</p>
            <ul className="pattern-list">
              {PATTERNS.map((pattern) => (
                <li key={pattern.name} className="pattern-pill">
                  <span
                    className="pattern-pill__dot"
                    style={{ backgroundColor: pattern.color, boxShadow: `0 0 12px ${pattern.color}` }}
                    aria-hidden="true"
                  />
                  {pattern.name}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        <motion.div
          className="console glass-deep"
          data-no-firework
          initial={{ opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <div className="console__head">
            <div className="console__title-wrap">
              <span className="console__icon" aria-hidden="true">
                <SparklesIcon className="size-5" />
              </span>
              <div>
                <p className="console__kicker">Celebration console</p>
                <h3 className="console__title">Conduct the night</h3>
              </div>
            </div>

            <div className="console__status" role="status" aria-live="polite">
              <span
                className={cn(
                  'status-dot',
                  paused && 'is-paused',
                  reducedMotion && !paused && 'is-reduced',
                  celebrationMode && !paused && !reducedMotion && 'is-live',
                )}
                aria-hidden="true"
              />
              {statusText}
            </div>
          </div>

          <div className="console__body">
            <div className="console__panel">
              <div className="control-label-row">
                <span className="control-label" id="intensity-label">
                  Launch intensity
                </span>
                <span className="control-note">Sets tempo, bloom size &amp; particle count</span>
              </div>

              <IntensitySelector value={intensity} onChange={onIntensityChange} />

              <div className="console__actions">
                <motion.button
                  type="button"
                  className="btn-primary console__action"
                  onClick={onLaunchRandom}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.2 }}
                >
                  <BurstIcon className="size-[18px]" />
                  <span>Launch a firework</span>
                </motion.button>

                <motion.button
                  type="button"
                  className="btn-ghost console__action"
                  onClick={onConfettiBurst}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.2 }}
                >
                  <ConfettiIcon className="size-[18px]" />
                  <span>Confetti burst</span>
                </motion.button>
              </div>

              <p className="console__tip">
                <span className="console__tip-icon" aria-hidden="true">
                  <SparkleIcon className="size-3.5" />
                </span>
                <span>
                  <strong>Tap the night:</strong> click or tap any open part of the page and a rocket
                  will bloom right there. Keyboard users can press{' '}
                  <kbd className="kbd">L</kbd> for a surprise launch.
                </span>
              </p>
            </div>

            <div className="console__side">
              <button
                type="button"
                role="switch"
                aria-checked={celebrationMode}
                aria-describedby="celebration-mode-desc"
                className={cn('mode-card', celebrationMode && 'is-on')}
                onClick={onToggleCelebration}
                disabled={reducedMotion && !celebrationMode}
              >
                <span className="mode-card__copy">
                  <span className="mode-card__kicker">Continuous celebration mode</span>
                  <span className="mode-card__title">
                    {celebrationMode ? 'The finale is rolling' : 'Keep the night going'}
                  </span>
                  <span id="celebration-mode-desc" className="mode-card__desc">
                    {reducedMotion
                      ? 'Auto-play is off while reduced motion is enabled.'
                      : 'Faster launches, grander blooms and rolling confetti showers.'}
                  </span>
                </span>
                <span className="switch" aria-hidden="true">
                  <span className="switch__thumb" />
                </span>
              </button>

              <div className="sky-controls">
                <button
                  type="button"
                  className={cn('sky-control', paused && 'is-active')}
                  onClick={onTogglePause}
                  aria-pressed={paused}
                >
                  <span className="sky-control__icon" aria-hidden="true">
                    {paused ? <PlayIcon className="size-[18px]" /> : <PauseIcon className="size-[18px]" />}
                  </span>
                  <span className="sky-control__text">
                    <span className="sky-control__kicker">Animation</span>
                    <span className="sky-control__name">{paused ? 'Resume sky' : 'Pause sky'}</span>
                  </span>
                </button>

                <button
                  type="button"
                  className={cn('sky-control', soundOn && 'is-active')}
                  data-sound-toggle
                  onClick={onToggleSound}
                  aria-pressed={soundOn}
                >
                  <span className="sky-control__icon" aria-hidden="true">
                    {soundOn ? (
                      <VolumeOnIcon className="size-[18px]" />
                    ) : (
                      <VolumeOffIcon className="size-[18px]" />
                    )}
                  </span>
                  <span className="sky-control__text">
                    <span className="sky-control__kicker">Sound FX</span>
                    <span className="sky-control__name">{soundOn ? 'Mute sound' : 'Unmute sound'}</span>
                  </span>
                </button>
              </div>

              <p className="console__sound-note">
                {soundOn
                  ? 'Sound is on and starts after your first tap or key press.'
                  : 'Sound stays silent until you turn it on.'}
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
