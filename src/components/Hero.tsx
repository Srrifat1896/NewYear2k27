import { motion, type Variants } from 'framer-motion';
import { Countdown } from './Countdown';
import { ArrowRightIcon, HeartIcon, SparkleIcon, SparklesIcon } from './Icons';

interface HeroProps {
  onCelebrateNow: () => void;
  onMidnight: () => void;
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const container: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.11, delayChildren: 0.08 },
  },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 26 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.85, ease: EASE },
  },
};

const titleReveal: Variants = {
  hidden: { opacity: 0, y: 34, scale: 0.975, filter: 'blur(12px)' },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: { duration: 1.15, ease: EASE },
  },
};

export function Hero({ onCelebrateNow, onMidnight }: HeroProps) {
  return (
    <section id="night" className="hero" aria-labelledby="hero-title">
      <div className="hero-orbit" aria-hidden="true">
        <span className="hero-orbit__ring hero-orbit__ring--one" />
        <span className="hero-orbit__ring hero-orbit__ring--two" />
        <span className="hero-orbit__planet hero-orbit__planet--one" />
        <span className="hero-orbit__planet hero-orbit__planet--two" />
      </div>

      <motion.div
        className="hero-content"
        variants={container}
        initial="hidden"
        animate="show"
      >
        <motion.p className="hero-eyebrow" variants={rise}>
          <span className="hero-eyebrow__line" aria-hidden="true" />
          <SparkleIcon className="size-3" />
          <span>One night · Infinite beginnings</span>
          <SparkleIcon className="size-3" />
          <span className="hero-eyebrow__line" aria-hidden="true" />
        </motion.p>

        <motion.h1
          id="hero-title"
          className="hero-title"
          variants={titleReveal}
          aria-label="Hello, 2027"
        >
          <span className="hero-title__hello" aria-hidden="true">
            Hello,
          </span>
          <span className="hero-title__year-wrap" aria-hidden="true">
            <span className="hero-title__year">2027</span>
            <SparkleIcon className="hero-title__spark hero-title__spark--one" />
            <SparkleIcon className="hero-title__spark hero-title__spark--two" />
          </span>
        </motion.h1>

        <motion.p className="hero-tagline" variants={rise}>
          The year is unwritten. <em>Let&rsquo;s begin with light.</em>
        </motion.p>

        <motion.p className="hero-copy" variants={rise}>
          Fireworks above, a fresh page below. Join the countdown to midnight in Dhaka and
          step into 2027 in full colour.
        </motion.p>

        <motion.div className="hero-countdown" variants={rise}>
          <Countdown onMidnight={onMidnight} />
        </motion.div>

        <motion.div className="hero-actions" variants={rise}>
          <motion.button
            type="button"
            className="btn-primary btn-lg"
            onClick={onCelebrateNow}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            <SparklesIcon className="size-[18px]" />
            <span>Celebrate now</span>
            <ArrowRightIcon className="size-4" />
          </motion.button>

          <motion.a
            href="#wishes"
            className="btn-ghost btn-lg"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            <HeartIcon className="size-[17px]" />
            <span>Send a wish</span>
          </motion.a>
        </motion.div>

        <motion.p className="hero-proof" variants={rise}>
          <span>Live Canvas fireworks</span>
          <span className="hero-proof__dot" aria-hidden="true" />
          <span>Real-time Dhaka countdown</span>
          <span className="hero-proof__dot" aria-hidden="true" />
          <span>Shareable wishes</span>
        </motion.p>
      </motion.div>

      <div className="hero-scroll" aria-hidden="true">
        <span>Scroll to celebrate</span>
        <span className="hero-scroll__line" />
      </div>
    </section>
  );
}
