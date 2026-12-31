import { motion, useMotionValueEvent, useScroll, useSpring } from 'framer-motion';
import { useState } from 'react';
import { cn } from '../lib/cn';
import {
  PauseIcon,
  PlayIcon,
  StarsMark,
  VolumeOffIcon,
  VolumeOnIcon,
} from './Icons';

interface HeaderProps {
  paused: boolean;
  soundOn: boolean;
  onTogglePause: () => void;
  onToggleSound: () => void;
}

const NAV_LINKS = [
  { href: '#night', label: 'The Night' },
  { href: '#celebrate', label: 'Celebrate' },
  { href: '#wishes', label: 'Wishes' },
  { href: '#message', label: 'Message' },
] as const;

export function Header({ paused, soundOn, onTogglePause, onToggleSound }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 32, mass: 0.35 });

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 24;
    setScrolled((previous) => (previous === next ? previous : next));
  });

  return (
    <header className={cn('site-header', scrolled && 'is-scrolled')} data-no-firework>
      <div className="site-header__inner">
        <a href="#night" className="brand" aria-label="Hello 2027 — back to the top">
          <span className="brand__orb">
            <StarsMark className="size-6" />
          </span>
          <span className="brand__text" aria-hidden="true">
            <span className="brand__hello">Hello</span>
            <span className="brand__year">2027</span>
          </span>
        </a>

        <nav className="primary-nav" aria-label="Primary navigation">
          <div className="primary-nav__pill">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="primary-nav__link">
                {link.label}
              </a>
            ))}
          </div>
        </nav>

        <div className="header-controls">
          <button
            type="button"
            className={cn('control-pill', soundOn && 'is-active')}
            data-sound-toggle
            onClick={onToggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Mute celebration sound' : 'Turn on celebration sound'}
            title={soundOn ? 'Mute sound' : 'Turn sound on'}
          >
            {soundOn ? (
              <VolumeOnIcon className="size-[18px]" />
            ) : (
              <VolumeOffIcon className="size-[18px]" />
            )}
            <span className="control-pill__label">{soundOn ? 'Sound on' : 'Sound off'}</span>
          </button>

          <button
            type="button"
            className={cn('control-pill', paused && 'is-paused')}
            onClick={onTogglePause}
            aria-pressed={paused}
            aria-label={paused ? 'Resume animations' : 'Pause animations'}
            title={paused ? 'Resume animations' : 'Pause animations'}
          >
            {paused ? <PlayIcon className="size-[17px]" /> : <PauseIcon className="size-[17px]" />}
            <span className="control-pill__label">{paused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>
      </div>

      <motion.div className="scroll-progress" style={{ scaleX: progress }} aria-hidden="true" />
    </header>
  );
}
