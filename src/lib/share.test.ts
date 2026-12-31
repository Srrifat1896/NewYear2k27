import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATE, NAME_MAX_LENGTH } from './greetings';
import { buildShareUrl, buildWhatsAppUrl, parseShareParams } from './share';

const BASE = 'https://new-year2k27.vercel.app/';

describe('parseShareParams', () => {
  it('returns clean defaults for an empty query string', () => {
    expect(parseShareParams('')).toEqual({
      to: '',
      from: '',
      template: DEFAULT_TEMPLATE,
      hasPersonalization: false,
    });
  });

  it('parses and sanitizes personalization parameters', () => {
    const state = parseShareParams(
      '?to=Ayesha%20Rahman&from=Rafiq&template=golden&utm_source=whatsapp',
    );
    expect(state).toEqual({
      to: 'Ayesha Rahman',
      from: 'Rafiq',
      template: 'golden',
      hasPersonalization: true,
    });
  });

  it('accepts a leading question mark or a bare query string', () => {
    expect(parseShareParams('to=Sam&template=serene').to).toBe('Sam');
    expect(parseShareParams('?to=Sam').to).toBe('Sam');
  });

  it('falls back to the default template for unknown values', () => {
    expect(parseShareParams('?template=neon').template).toBe(DEFAULT_TEMPLATE);
    expect(parseShareParams('?template=').template).toBe(DEFAULT_TEMPLATE);
    expect(parseShareParams('?template=STARLIT').template).toBe(DEFAULT_TEMPLATE);
  });

  it('neutralises XSS and control characters in URL parameters', () => {
    const state = parseShareParams(
      '?to=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&from=%3Cscript%3Ealert(2)%3C%2Fscript%3E%00',
    );
    expect(state.to).toBe('img src=x onerror=alert(1)');
    expect(state.from).toBe('scriptalert(2)/script');
    expect(state.to).not.toMatch(/[<>]/);
    expect(state.from).not.toMatch(/[<>]/);
    expect(state.hasPersonalization).toBe(true);
  });

  it('truncates overlong names from URLs', () => {
    const state = parseShareParams(`?to=${'B'.repeat(200)}`);
    expect(Array.from(state.to)).toHaveLength(NAME_MAX_LENGTH);
  });

  it('marks personalization as present when any recognized key exists, even if blank', () => {
    expect(parseShareParams('?to=').hasPersonalization).toBe(true);
    expect(parseShareParams('?from=').hasPersonalization).toBe(true);
    expect(parseShareParams('?template=golden').hasPersonalization).toBe(true);
    expect(parseShareParams('?foo=bar').hasPersonalization).toBe(false);
  });

  it('uses the first value for repeated parameters deterministically', () => {
    expect(parseShareParams('?to=First&to=Second').to).toBe('First');
  });
});

describe('buildShareUrl', () => {
  it('builds a clean absolute URL with encoded parameters and a section hash', () => {
    const url = buildShareUrl(BASE, { to: 'Ayesha', from: 'Rafiq', template: 'golden' });
    expect(url).toBe(`${BASE}?to=Ayesha&from=Rafiq&template=golden#wishes`);
  });

  it('omits blank names but always includes the allow-listed template', () => {
    const url = buildShareUrl(BASE, { to: '   ', from: '', template: 'electric' });
    expect(url).toBe(`${BASE}?template=electric#wishes`);
  });

  it('encodes spaces, ampersands, non-Latin text and emoji safely', () => {
    const url = buildShareUrl(BASE, {
      to: 'Ayesha & Rafiq 🎉',
      from: 'সবুজ',
      template: 'starlit',
    });
    const parsed = new URL(url);
    expect(parsed.searchParams.get('to')).toBe('Ayesha & Rafiq 🎉');
    expect(parsed.searchParams.get('from')).toBe('সবুজ');
    expect(url).not.toContain(' ');
    expect(url).not.toContain('&Rafiq');
  });

  it('drops existing query parameters such as dev-only test flags', () => {
    const url = buildShareUrl(`${BASE}?testIn=10&utm_source=x`, {
      to: 'Ayesha',
      from: '',
      template: 'serene',
    });
    expect(url).not.toContain('testIn');
    expect(url).not.toContain('utm_source');
    expect(url).toBe(`${BASE}?to=Ayesha&template=serene#wishes`);
  });

  it('sanitizes names and invalid templates before building', () => {
    const url = buildShareUrl(BASE, {
      to: '<b>Sam</b>',
      from: 'A\u202eB',
      template: 'hacked' as never,
    });
    const parsed = new URL(url);
    expect(parsed.searchParams.get('to')).toBe('bSam/b');
    expect(parsed.searchParams.get('from')).toBe('AB');
    expect(parsed.searchParams.get('template')).toBe(DEFAULT_TEMPLATE);
  });

  it('supports removing the hash', () => {
    const url = buildShareUrl(BASE, { to: 'Ayesha', template: 'starlit' }, '');
    expect(url).toBe(`${BASE}?to=Ayesha&template=starlit`);
  });

  it('round-trips through parseShareParams', () => {
    const input = { to: 'Ayesha Rahman', from: 'Rafiq', template: 'golden' as const };
    const url = buildShareUrl(BASE, input);
    const state = parseShareParams(new URL(url).search);
    expect(state).toMatchObject(input);
    expect(state.hasPersonalization).toBe(true);
  });
});

describe('buildWhatsAppUrl', () => {
  it('encodes the full message for wa.me', () => {
    const text = 'Dear Ayesha, Happy New Year 2027! ✨\nhttps://new-year2k27.vercel.app/?to=Ayesha';
    const url = buildWhatsAppUrl(text);
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(url).toBe(`https://wa.me/?text=${encodeURIComponent(text)}`);
    expect(url).not.toContain('\n');
    expect(url).not.toContain(' ');
  });
});
