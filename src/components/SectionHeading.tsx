import { motion, type Variants } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const headingVariants: Variants = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE } },
};

interface SectionHeadingProps {
  id?: string;
  eyebrow: string;
  title: ReactNode;
  copy?: string;
  align?: 'left' | 'center';
}

export function SectionHeading({ id, eyebrow, title, copy, align = 'left' }: SectionHeadingProps) {
  return (
    <motion.div
      className={cn('section-heading', align === 'center' && 'section-heading--center')}
      variants={headingVariants}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.35 }}
    >
      <p className="section-eyebrow">
        <span className="section-eyebrow__line" aria-hidden="true" />
        <span>{eyebrow}</span>
        {align === 'center' ? <span className="section-eyebrow__line" aria-hidden="true" /> : null}
      </p>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {copy ? <p className="section-copy">{copy}</p> : null}
    </motion.div>
  );
}
