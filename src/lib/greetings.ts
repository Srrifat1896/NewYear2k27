export const TEMPLATE_IDS = ['starlit', 'golden', 'electric', 'serene'] as const;
export type GreetingTemplateId = (typeof TEMPLATE_IDS)[number];
export const DEFAULT_TEMPLATE: GreetingTemplateId = 'starlit';
export const NAME_MAX_LENGTH = 36;

export interface TemplatePalette {
  /** Primary accent — names, borders, glows. */
  primary: string;
  /** Secondary accent — gradients and highlights. */
  secondary: string;
  /** Warm highlight — stars, seals, small details. */
  accent: string;
  /** Deep card backdrop. */
  surface: string;
  /** Soft radial glow at the top-right of the card. */
  glow: string;
}

export interface GreetingTemplate {
  id: GreetingTemplateId;
  name: string;
  tagline: string;
  description: string;
  /** Short glyph used on the template selector. */
  glyph: string;
  palette: TemplatePalette;
  body: string;
  closing: string;
}

export const GREETING_TEMPLATES: readonly GreetingTemplate[] = [
  {
    id: 'starlit',
    name: 'Starlit',
    tagline: 'A sky full of possibility',
    description: 'Dreamy, warm and a little cinematic.',
    glyph: '✦',
    palette: {
      primary: '#ff7fbd',
      secondary: '#8f8cff',
      accent: '#ffd782',
      surface: '#140d2e',
      glow: 'rgba(255, 95, 169, 0.36)',
    },
    body: 'May 2027 arrive like a sky full of fireworks — brilliant, boundless, and beautifully yours. May you find laughter in ordinary moments, courage for the unmarked road, and people who make your heart feel like home.',
    closing: 'Wishing you a year that shines,',
  },
  {
    id: 'golden',
    name: 'Golden Hour',
    tagline: 'To the moments that glow',
    description: 'Sun-drenched, joyful and timeless.',
    glyph: '☀',
    palette: {
      primary: '#ffc65c',
      secondary: '#ff8a4c',
      accent: '#fff0b8',
      surface: '#1d1022',
      glow: 'rgba(255, 170, 76, 0.36)',
    },
    body: 'Here’s to the golden hours ahead — slow mornings, brave leaps, and memories that glow long after the lights go down. May 2027 bring you every beautiful thing you’ve been quietly hoping for.',
    closing: 'With warmth and brightest wishes,',
  },
  {
    id: 'electric',
    name: 'Electric',
    tagline: 'New year, new energy',
    description: 'Bold, bright and ready to dance.',
    glyph: '⚡',
    palette: {
      primary: '#48e7ff',
      secondary: '#5c8dff',
      accent: '#ff74c8',
      surface: '#07162f',
      glow: 'rgba(57, 214, 255, 0.34)',
    },
    body: 'New year, new energy, new adventures. May 2027 move you forward with courage, fill your days with good surprises, and bring you closer to everything you’re dreaming of. The dance floor is yours.',
    closing: 'Let’s make it unforgettable,',
  },
  {
    id: 'serene',
    name: 'Serene',
    tagline: 'A softer, brighter year',
    description: 'Quiet, tender and full of light.',
    glyph: '❋',
    palette: {
      primary: '#9be8d2',
      secondary: '#b3a4ff',
      accent: '#ffe3a8',
      surface: '#0d1b2b',
      glow: 'rgba(130, 224, 208, 0.3)',
    },
    body: 'May 2027 meet you gently and surprise you often. Wishing you calm mornings, clear answers, deep laughter, and the quiet joy of becoming exactly who you are meant to be.',
    closing: 'With love and quiet hope,',
  },
] as const;

const templateMap = new Map<string, GreetingTemplate>(GREETING_TEMPLATES.map((item) => [item.id, item]));

export function isTemplateId(value: unknown): value is GreetingTemplateId {
  return typeof value === 'string' && templateMap.has(value);
}

export function getTemplate(id: unknown): GreetingTemplate {
  return (isTemplateId(id) ? templateMap.get(id) : undefined) ?? GREETING_TEMPLATES[0];
}

/**
 * Names are rendered as text only (never HTML), and this sanitizer adds a
 * defense-in-depth pass for URL parameters and pasted input: Unicode normalized,
 * control / bidi-override / zero-width characters removed, angle brackets and
 * backticks stripped, whitespace collapsed, and length capped by code point.
 */
export function sanitizeName(value: unknown, maxLength: number = NAME_MAX_LENGTH): string {
  if (typeof value !== 'string') return '';

  const cleaned = value
    .normalize('NFKC')
    // Treat line breaks and tabs as word separators before removing controls.
    .replace(/[\t\n\v\f\r\u0085\u2028\u2029]/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
    .replace(/[<>`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return Array.from(cleaned).slice(0, Math.max(0, maxLength)).join('').trim();
}

export interface GreetingInput {
  to: string;
  from: string;
  template: GreetingTemplateId;
}

export interface Greeting {
  to: string;
  from: string;
  /** Safe display fallback when no recipient name was entered. */
  displayTo: string;
  template: GreetingTemplate;
  body: string;
  closing: string;
  signature: string;
  /** Plain-text version for clipboard and messaging apps. */
  shareText: string;
  /** WhatsApp-ready message text (the URL is appended by the share helper). */
  shortText: string;
}

/** Always returns a safe, complete greeting, even for blank or hostile input. */
export function createGreeting(input: Partial<GreetingInput> | null | undefined): Greeting {
  const safeTo = sanitizeName(input?.to);
  const safeFrom = sanitizeName(input?.from);
  const template = getTemplate(input?.template);
  const displayTo = safeTo || 'Friend';
  const signature = safeFrom;
  const shortText = `Dear ${displayTo}, ${template.body} Happy New Year 2027! ✨`;
  const lines = [`Dear ${displayTo},`, '', template.body, '', 'Happy New Year 2027! ✨', '', template.closing];

  if (signature) lines.push(signature);

  return {
    to: safeTo,
    from: safeFrom,
    displayTo,
    template,
    body: template.body,
    closing: template.closing,
    signature,
    shareText: lines.join('\n'),
    shortText,
  };
}
