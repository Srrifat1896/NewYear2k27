import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Backdrop } from './components/Backdrop';
import { CelebrationSection } from './components/CelebrationSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import {
  ClockIcon,
  CloseIcon,
  SparkleIcon,
  SparklesIcon,
} from './components/Icons';
import { InspirationSection } from './components/InspirationSection';
import { WishesSection } from './components/WishesSection';
import { ConfettiEngine } from './engine/confetti';
import { FireworksEngine, type FireworkStyle, type Intensity } from './engine/fireworks';
import { CelebrationSound } from './engine/sound';
import { getTimeTravelInfo } from './lib/clock';
import { cn } from './lib/cn';

interface ToastState {
  id: number;
  message: string;
}

const INTERACTIVE_SELECTOR = [
  'a',
  'button',
  'input',
  'textarea',
  'select',
  'label',
  'summary',
  '[role="button"]',
  '[role="switch"]',
  '[role="radio"]',
  '[contenteditable="true"]',
  '[data-no-firework]',
].join(', ');

const FIREWORK_STYLES: FireworkStyle[] = [
  'circular',
  'ring',
  'willow',
  'chrysanthemum',
  'multicolor',
];

const STORAGE_KEY = 'hello2027:midnight-celebrated';
const TEST_STORAGE_KEY = 'hello2027:midnight-celebrated:test';

function Toast({ message }: { message: string }) {
  return (
    <motion.div
      className="toast"
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 16, x: '-50%', scale: 0.96 }}
      animate={{ opacity: 1, y: 0, x: '-50%', scale: 1 }}
      exit={{ opacity: 0, y: 10, x: '-50%', scale: 0.97 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      <SparkleIcon className="size-4 shrink-0 text-[var(--color-gold)]" />
      <span>{message}</span>
    </motion.div>
  );
}

function MidnightBanner({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      className="midnight-banner glass-strong"
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: -18, x: '-50%', scale: 0.96 }}
      animate={{ opacity: 1, y: 0, x: '-50%', scale: 1 }}
      exit={{ opacity: 0, y: -12, x: '-50%', scale: 0.97 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="midnight-banner__icon" aria-hidden="true">
        <SparklesIcon className="size-5" />
      </span>
      <span className="midnight-banner__copy">
        <strong>Midnight in Dhaka</strong>
        <span>Welcome to 2027 — the celebration is live.</span>
      </span>
      <button
        type="button"
        className="midnight-banner__close"
        onClick={onClose}
        aria-label="Dismiss midnight announcement"
      >
        <CloseIcon className="size-4" />
      </button>
    </motion.div>
  );
}

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const reducedMotion = prefersReducedMotion === true;

  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [intensity, setIntensity] = useState<Intensity>('festive');
  const [celebrationMode, setCelebrationMode] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [midnightNotice, setMidnightNotice] = useState(false);

  const fireworksCanvasRef = useRef<HTMLCanvasElement>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement>(null);
  const fireworksRef = useRef<FireworksEngine | null>(null);
  const confettiRef = useRef<ConfettiEngine | null>(null);
  const soundRef = useRef<CelebrationSound | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const midnightHandledRef = useRef(false);
  const latestRef = useRef({ paused, soundOn, reducedMotion, intensity, celebrationMode });

  useEffect(() => {
    latestRef.current = { paused, soundOn, reducedMotion, intensity, celebrationMode };
  }, [paused, soundOn, reducedMotion, intensity, celebrationMode]);

  const timeTravelInfo = typeof window === 'undefined' ? null : getTimeTravelInfo();

  // ---------------------------------------------------------------------------
  // Notification helpers
  // ---------------------------------------------------------------------------

  const showToast = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToast({ id, message });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3800);
  }, []);

  // ---------------------------------------------------------------------------
  // Engines: sound, fireworks, confetti
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const sound = new CelebrationSound();
    soundRef.current = sound;
    return () => {
      sound.destroy();
      if (soundRef.current === sound) soundRef.current = null;
    };
  }, []);

  // Browsers require a user gesture before Web Audio can play. Sound is on by
  // default and unlocks on the first tap or key press anywhere on the page.
  useEffect(() => {
    if (!soundOn) return;

    const unlockSound = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[data-sound-toggle]')) return;

      window.removeEventListener('pointerdown', unlockSound, true);
      window.removeEventListener('keydown', unlockSound, true);
      void soundRef.current?.setEnabled(true).then((enabled) => {
        if (!enabled) setSoundOn(false);
      });
    };

    window.addEventListener('pointerdown', unlockSound, true);
    window.addEventListener('keydown', unlockSound, true);
    return () => {
      window.removeEventListener('pointerdown', unlockSound, true);
      window.removeEventListener('keydown', unlockSound, true);
    };
  }, [soundOn]);

  useEffect(() => {
    const fireworksCanvas = fireworksCanvasRef.current;
    const confettiCanvas = confettiCanvasRef.current;
    if (!fireworksCanvas || !confettiCanvas) return;

    let fireworks: FireworksEngine | null = null;
    let confetti: ConfettiEngine | null = null;
    const initialReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    try {
      fireworks = new FireworksEngine({
        canvas: fireworksCanvas,
        reducedMotion: initialReduced,
        onLaunch: (power) => soundRef.current?.playLaunch(power),
        onExplosion: ({ power, style }) => soundRef.current?.playExplosion(power, style),
      });
      confetti = new ConfettiEngine({ canvas: confettiCanvas, reducedMotion: initialReduced });

      fireworks.setIntensity(latestRef.current.intensity);
      fireworks.setCelebration(latestRef.current.celebrationMode);
      if (latestRef.current.paused) {
        fireworks.setPaused(true);
        confetti.setPaused(true);
      }

      fireworks.start();
      confetti.start();
      fireworksRef.current = fireworks;
      confettiRef.current = confetti;
    } catch (error) {
      console.error('Unable to start the celebration canvases.', error);
      fireworks?.destroy();
      confetti?.destroy();
    }

    return () => {
      if (fireworksRef.current === fireworks) fireworksRef.current = null;
      if (confettiRef.current === confetti) confettiRef.current = null;
      fireworks?.destroy();
      confetti?.destroy();
    };
  }, []);

  useEffect(() => {
    fireworksRef.current?.setPaused(paused);
    confettiRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    fireworksRef.current?.setIntensity(intensity);
  }, [intensity]);

  useEffect(() => {
    fireworksRef.current?.setCelebration(celebrationMode);
  }, [celebrationMode]);

  useEffect(() => {
    fireworksRef.current?.setReducedMotion(reducedMotion);
    confettiRef.current?.setReducedMotion(reducedMotion);
    if (reducedMotion) setCelebrationMode(false);
  }, [reducedMotion]);

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  // Auto-dismiss the midnight announcement, resilient to StrictMode remounts.
  useEffect(() => {
    if (!midnightNotice) return;
    const timer = window.setTimeout(() => setMidnightNotice(false), 9000);
    return () => window.clearTimeout(timer);
  }, [midnightNotice]);

  // ---------------------------------------------------------------------------
  // Celebration actions
  // ---------------------------------------------------------------------------

  const startConfettiShow = useCallback((level: 'normal' | 'finale' = 'normal') => {
    const engine = confettiRef.current;
    if (!engine) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const mobile = width < 640;
    const sizeScale = mobile ? 0.84 : 1;
    const isFinale = level === 'finale';
    const sideCount = Math.round((mobile ? 52 : 84) * (isFinale ? 1 : 0.78));

    engine.shower({
      durationMs: isFinale ? 5200 : 3300,
      intensity: (isFinale ? 1.5 : 1.05) * (mobile ? 0.85 : 1),
    });
    engine.burst(-width * 0.02, height * 0.98, {
      count: sideCount,
      angle: -Math.PI / 2 + 0.72,
      spread: 0.32,
      power: 1.25 * sizeScale,
    });
    engine.burst(width * 1.02, height * 0.98, {
      count: sideCount,
      angle: -Math.PI / 2 - 0.72,
      spread: 0.32,
      power: 1.25 * sizeScale,
    });
    engine.burst(width * 0.5, height * 0.8, {
      count: Math.round(sideCount * 0.7),
      angle: -Math.PI / 2,
      spread: 1.05,
      power: 0.95 * sizeScale,
    });
  }, []);

  // The Countdown child fires `onMidnight` from its mount effect, which runs
  // before this parent's engine effect. If the page is opened after midnight,
  // replay the finale here once the canvases exist.
  useEffect(() => {
    if (!midnightHandledRef.current) return;
    if (latestRef.current.reducedMotion) return;
    fireworksRef.current?.triggerFinale();
    startConfettiShow('finale');
  }, [startConfettiShow]);

  const handleMidnight = useCallback(() => {
    if (midnightHandledRef.current) return;
    midnightHandledRef.current = true;

    const isTestClock = getTimeTravelInfo() !== null;
    if (!isTestClock) {
      try {
        if (window.sessionStorage.getItem(STORAGE_KEY)) return;
        window.sessionStorage.setItem(STORAGE_KEY, '1');
      } catch {
        // Storage can be blocked in privacy modes; the show must still go on.
      }
    } else {
      try {
        window.sessionStorage.removeItem(TEST_STORAGE_KEY);
      } catch {
        // Ignore storage errors in test mode.
      }
    }

    const isReduced = latestRef.current.reducedMotion;
    if (isReduced) {
      showToast('Midnight in Dhaka — Happy New Year 2027! ✨');
    } else {
      setCelebrationMode(true);
      fireworksRef.current?.triggerFinale();
      startConfettiShow('finale');
      showToast('Dhaka has rung in 2027 — let the sky celebrate!');
    }

    setMidnightNotice(true);
  }, [showToast, startConfettiShow]);

  const handleCelebrateNow = useCallback(() => {
    if (latestRef.current.paused) setPaused(false);

    if (latestRef.current.reducedMotion) {
      const launched = fireworksRef.current?.launchRandom({ style: 'ring', power: 0.9 });
      if (launched) {
        showToast('A gentle bloom, just for you — reduced motion keeps auto-play off.');
      }
      return;
    }

    setCelebrationMode(true);
    fireworksRef.current?.triggerFinale();
    startConfettiShow('finale');
    showToast('The sky is yours — Happy New Year 2027!');
  }, [showToast, startConfettiShow]);

  const handleToggleCelebration = useCallback(() => {
    const next = !celebrationMode;

    if (next) {
      if (latestRef.current.reducedMotion) {
        showToast('Celebration mode needs motion — individual launches are still yours to enjoy.');
        return;
      }
      if (latestRef.current.paused) setPaused(false);
      fireworksRef.current?.triggerFinale();
      startConfettiShow('normal');
      showToast('Nonstop celebration mode is on — enjoy the show!');
    } else {
      showToast('Celebration mode is off. The sky keeps sparkling on its own.');
    }

    setCelebrationMode(next);
  }, [celebrationMode, showToast, startConfettiShow]);

  const handleLaunchRandom = useCallback(() => {
    if (latestRef.current.paused) setPaused(false);

    const style = FIREWORK_STYLES[Math.floor(Math.random() * FIREWORK_STYLES.length)];
    const basePower =
      intensity === 'gentle' ? 0.94 : intensity === 'festive' ? 1.08 : 1.2;
    const launched = fireworksRef.current?.launchRandom({
      style,
      power: basePower + Math.random() * 0.06,
    });

    if (!launched) {
      showToast('Give the sky a breath — try launching again in a moment.');
    }
  }, [intensity, showToast]);

  const handleConfettiBurst = useCallback(() => {
    if (latestRef.current.paused) setPaused(false);

    const engine = confettiRef.current;
    if (!engine) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const mobile = width < 640;

    engine.burst(width * 0.1, height * 0.9, {
      count: mobile ? 42 : 66,
      angle: -Math.PI / 2 + 0.58,
      spread: 0.38,
      power: 1.08,
    });
    engine.burst(width * 0.9, height * 0.9, {
      count: mobile ? 42 : 66,
      angle: -Math.PI / 2 - 0.58,
      spread: 0.38,
      power: 1.08,
    });
    engine.burst(width * 0.5, height * 0.62, {
      count: mobile ? 36 : 54,
      angle: -Math.PI / 2,
      spread: 1.1,
      power: 0.86,
    });

    if (!latestRef.current.reducedMotion) {
      engine.shower({ durationMs: 1800, intensity: 0.9 });
    }

    showToast('Confetti burst — because one celebration deserves another.');
  }, [showToast]);

  const handleTogglePause = useCallback(() => {
    setPaused((previous) => !previous);
  }, []);

  const handleToggleSound = useCallback(async () => {
    const sound = soundRef.current;
    if (!sound) return;

    const shouldEnable = !latestRef.current.soundOn;
    if (shouldEnable) {
      const enabled = await sound.setEnabled(true);
      setSoundOn(enabled);
      showToast(
        enabled
          ? 'Sound on — launch whooshes and booms enabled.'
          : 'Sound isn’t available in this browser.',
      );
    } else {
      await sound.setEnabled(false);
      setSoundOn(false);
      showToast('Sound muted. The sky is still live.');
    }
  }, [showToast]);

  const handleWishGenerated = useCallback((origin: { x: number; y: number }) => {
    const state = latestRef.current;
    if (state.reducedMotion || state.paused) return;

    confettiRef.current?.burst(origin.x, origin.y, {
      count: 30,
      angle: -Math.PI / 2,
      spread: 1.05,
      power: 0.55,
      jitter: 18,
    });
  }, []);

  // ---------------------------------------------------------------------------
  // Global interactions: tap/click the open sky, or press L for a surprise
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const handleSkyClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;

      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(INTERACTIVE_SELECTOR)) return;

      const selection = window.getSelection?.();
      if (selection && selection.toString().trim().length > 0) return;

      if (latestRef.current.paused || latestRef.current.reducedMotion) return;
      fireworksRef.current?.launchAt(event.clientX, event.clientY, {
        power: 1 + Math.random() * 0.16,
      });
    };

    window.addEventListener('click', handleSkyClick);
    return () => window.removeEventListener('click', handleSkyClick);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key.toLowerCase() === 'l') {
        event.preventDefault();
        handleLaunchRandom();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleLaunchRandom]);

  // Gentle rolling confetti pulses while continuous celebration mode is active.
  useEffect(() => {
    if (!celebrationMode || reducedMotion || paused) return;

    const timer = window.setInterval(() => {
      if (document.hidden || latestRef.current.paused) return;
      confettiRef.current?.shower({ durationMs: 2300, intensity: 0.9 });
    }, 6200);

    return () => window.clearInterval(timer);
  }, [celebrationMode, reducedMotion, paused]);

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn('app', paused && 'is-paused')}>
        <a className="skip-link" href="#main">
          Skip to the celebration
        </a>

        <Backdrop />

        <canvas
          ref={fireworksCanvasRef}
          className="fx-canvas"
          aria-hidden="true"
          data-testid="fireworks-canvas"
        />
        <canvas
          ref={confettiCanvasRef}
          className="confetti-canvas"
          aria-hidden="true"
          data-testid="confetti-canvas"
        />

        <Header
          paused={paused}
          soundOn={soundOn}
          onTogglePause={handleTogglePause}
          onToggleSound={handleToggleSound}
        />

        <main id="main" className="site-main">
          <Hero onCelebrateNow={handleCelebrateNow} onMidnight={handleMidnight} />

          <CelebrationSection
            paused={paused}
            soundOn={soundOn}
            intensity={intensity}
            celebrationMode={celebrationMode}
            reducedMotion={reducedMotion}
            onIntensityChange={setIntensity}
            onToggleCelebration={handleToggleCelebration}
            onLaunchRandom={handleLaunchRandom}
            onConfettiBurst={handleConfettiBurst}
            onTogglePause={handleTogglePause}
            onToggleSound={handleToggleSound}
          />

          <WishesSection
            reducedMotion={reducedMotion}
            onNotify={showToast}
            onGenerated={handleWishGenerated}
          />

          <InspirationSection />
        </main>

        <Footer />

        <AnimatePresence>
          {midnightNotice ? (
            <MidnightBanner key="midnight-banner" onClose={() => setMidnightNotice(false)} />
          ) : null}
          {toast ? <Toast key={toast.id} message={toast.message} /> : null}
        </AnimatePresence>

        {timeTravelInfo ? (
          <div className="time-travel-badge" data-no-firework>
            <ClockIcon className="size-3.5" aria-hidden="true" />
            <span>Test clock · {timeTravelInfo.label}</span>
          </div>
        ) : null}
      </div>
    </MotionConfig>
  );
}
