import { describe, expect, it } from 'vitest';
import {
  createGreeting,
  DEFAULT_TEMPLATE,
  getTemplate,
  GREETING_TEMPLATES,
  isTemplateId,
  NAME_MAX_LENGTH,
  sanitizeName,
  TEMPLATE_IDS,
  type GreetingTemplateId,
} from './greetings';

describe('greeting templates', () => {
  it('exposes four unique, allow-listed templates with complete content', () => {
    expect(TEMPLATE_IDS).toEqual(['starlit', 'golden', 'electric', 'serene']);
    expect(new Set(GREETING_TEMPLATES.map((item) => item.id)).size).toBe(4);
    for (const template of GREETING_TEMPLATES) {
      expect(template.body.length).toBeGreaterThan(80);
      expect(template.closing.length).toBeGreaterThan(5);
      expect(template.glyph.length).toBeGreaterThan(0);
      expect(template.palette.primary).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('validates template ids and falls back safely', () => {
    expect(isTemplateId('golden')).toBe(true);
    expect(isTemplateId('unknown')).toBe(false);
    expect(isTemplateId(null)).toBe(false);
    expect(getTemplate('nope').id).toBe(DEFAULT_TEMPLATE);
    expect(getTemplate(undefined).id).toBe(DEFAULT_TEMPLATE);
  });
});

describe('sanitizeName', () => {
  it('trims and collapses whitespace', () => {
    expect(sanitizeName('  Ayesha   Rahman  ')).toBe('Ayesha Rahman');
    expect(sanitizeName('\n\tAyesha\r\nRahman')).toBe('Ayesha Rahman');
  });

  it('strips angle brackets and backticks', () => {
    expect(sanitizeName('<script>alert(1)</script>')).toBe('scriptalert(1)/script');
    expect(sanitizeName('`Ayesha`')).toBe('Ayesha');
    expect(sanitizeName('<b>Ayesha</b>')).toBe('bAyesha/b');
  });

  it('removes control, zero-width and bidi-override characters', () => {
    expect(sanitizeName('Aye\u0000sha\u200b \u202eRahman\u202c')).toBe('Ayesha Rahman');
    expect(sanitizeName('A\u0007B\u001fC\u007fD\ufeffE')).toBe('ABCDE');
  });

  it('keeps international letters and emoji', () => {
    expect(sanitizeName('সবুজ')).toBe('সবুজ');
    expect(sanitizeName('محمد')).toBe('محمد');
    expect(sanitizeName('Zoë 🎉')).toBe('Zoë 🎉');
  });

  it('caps length by code points without splitting surrogate pairs', () => {
    const long = 'A'.repeat(100);
    expect(Array.from(sanitizeName(long))).toHaveLength(NAME_MAX_LENGTH);

    const emoji = '🎉'.repeat(60);
    const cleaned = sanitizeName(emoji);
    expect(Array.from(cleaned)).toHaveLength(NAME_MAX_LENGTH);
    expect(cleaned).toBe('🎉'.repeat(NAME_MAX_LENGTH));
  });

  it('respects a custom maximum length', () => {
    expect(sanitizeName('Ayesha Rahman', 6)).toBe('Ayesha');
  });

  it('returns an empty string for non-string input', () => {
    expect(sanitizeName(null)).toBe('');
    expect(sanitizeName(undefined)).toBe('');
    expect(sanitizeName(42)).toBe('');
    expect(sanitizeName({ name: 'Ayesha' })).toBe('');
  });
});

describe('createGreeting', () => {
  it('creates a complete greeting with a recipient, sender and template', () => {
    const greeting = createGreeting({ to: '  Ayesha  ', from: ' Rafiq ', template: 'golden' });
    expect(greeting.displayTo).toBe('Ayesha');
    expect(greeting.signature).toBe('Rafiq');
    expect(greeting.template.id).toBe('golden');
    expect(greeting.body).toBe(getTemplate('golden').body);
    expect(greeting.closing).toBe(getTemplate('golden').closing);
    expect(greeting.shareText).toContain('Dear Ayesha,');
    expect(greeting.shareText).toContain('Happy New Year 2027!');
    expect(greeting.shareText).toContain('Rafiq');
    expect(greeting.shortText).toContain('Dear Ayesha,');
    expect(greeting.shortText).toContain('Happy New Year 2027!');
  });

  it('falls back to “Friend” when the recipient is blank or only stripped characters', () => {
    expect(createGreeting({ to: '', from: '', template: 'starlit' }).displayTo).toBe('Friend');
    expect(createGreeting({ to: '<>', from: '', template: 'starlit' }).displayTo).toBe('Friend');
    expect(createGreeting(null).displayTo).toBe('Friend');
    expect(createGreeting(undefined).displayTo).toBe('Friend');
  });

  it('omits the signature when no sender is provided', () => {
    const greeting = createGreeting({ to: 'Ayesha', from: '   ', template: 'serene' });
    expect(greeting.signature).toBe('');
    expect(greeting.shareText.endsWith(greeting.closing)).toBe(true);
  });

  it('neutralises hostile input and keeps the template allow-list', () => {
    const hostileTemplate = '"><img src=x onerror=alert(1)>' as GreetingTemplateId;
    const greeting = createGreeting({
      to: '<img src=x onerror=alert(1)>',
      from: '<script>alert(2)</script>',
      template: hostileTemplate,
    });
    expect(greeting.template.id).toBe(DEFAULT_TEMPLATE);
    expect(greeting.displayTo).not.toContain('<');
    expect(greeting.displayTo).not.toContain('>');
    expect(greeting.signature).not.toContain('<');
    expect(greeting.signature).not.toContain('>');
  });

  it('caps overlong recipient names in the greeting output', () => {
    const greeting = createGreeting({ to: 'A'.repeat(120), from: '', template: 'electric' });
    expect(Array.from(greeting.displayTo)).toHaveLength(NAME_MAX_LENGTH);
  });
});
