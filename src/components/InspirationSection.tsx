import { motion, type Variants } from 'framer-motion';
import { cn } from '../lib/cn';
import { SparkleIcon } from './Icons';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const WORDS: Array<{ text: string; accent?: boolean }> = [
  { text: 'Every' },
  { text: 'ending' },
  { text: 'is' },
  { text: 'a' },
  { text: 'doorway.' },
  { text: 'Step', accent: true },
  { text: 'through,', accent: true },
  { text: 'and', accent: true },
  { text: 'let', accent: true },
  { text: 'the', accent: true },
  { text: 'light', accent: true },
  { text: 'in.', accent: true },
];

const wordContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.08 } },
};

const wordReveal: Variants = {
  hidden: { y: '118%', opacity: 0, rotate: 2.5 },
  show: {
    y: '0%',
    opacity: 1,
    rotate: 0,
    transition: { duration: 0.82, ease: EASE },
  },
};

export function InspirationSection() {
  return (
    <section id="message" className="section inspiration-section" aria-labelledby="inspiration-title">
      <div className="inspiration-orbs" aria-hidden="true">
        <span className="inspiration-orb inspiration-orb--left" />
        <span className="inspiration-orb inspiration-orb--right" />
      </div>

      <div className="section-inner inspiration-inner">
        <motion.p
          className="section-eyebrow inspiration-eyebrow"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <span className="section-eyebrow__line" aria-hidden="true" />
          <span>A note for the year ahead</span>
          <span className="section-eyebrow__line" aria-hidden="true" />
        </motion.p>

        <span className="inspiration-quote-mark" aria-hidden="true">
          &ldquo;
        </span>

        <motion.h2
          id="inspiration-title"
          className="inspiration-title"
          aria-label="Every ending is a doorway. Step through, and let the light in."
          variants={wordContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.4 }}
        >
          {WORDS.map((word, index) => (
            <span className="insp-word-mask" key={`${word.text}-${index}`} aria-hidden="true">
              <motion.span
                className={cn('insp-word', word.accent && 'insp-word--accent')}
                variants={wordReveal}
              >
                {word.text}
              </motion.span>
            </span>
          ))}
        </motion.h2>

        <motion.p
          className="inspiration-copy"
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.8, delay: 0.25, ease: EASE }}
        >
          You don&rsquo;t need a perfect plan for a whole year. Just one brave yes, one open heart,
          and one small step toward what makes you feel alive. May 2027 be kind to your hopes — and
          may you be brave enough to meet them.
        </motion.p>

        <motion.div
          className="inspiration-pillars"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.8, delay: 0.4, ease: EASE }}
          aria-label="Dream louder, love deeper, begin again"
        >
          <span>Dream louder.</span>
          <SparkleIcon className="size-3" />
          <span>Love deeper.</span>
          <SparkleIcon className="size-3" />
          <span>Begin again.</span>
        </motion.div>

        <motion.div
          className="inspiration-signature"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.9, delay: 0.55 }}
        >
          <span className="inspiration-signature__line" aria-hidden="true" />
          <span>With hope, always</span>
          <span className="inspiration-signature__line" aria-hidden="true" />
        </motion.div>
      </div>
    </section>
  );
}
