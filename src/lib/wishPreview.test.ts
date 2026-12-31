import { describe, expect, it } from 'vitest';
import wishPreview from '../../api/wish';

describe('WhatsApp wish preview endpoint', () => {
  it('returns a personalized, text-only Open Graph preview for WhatsApp', async () => {
    const response = await wishPreview.fetch(
      new Request('https://new-year2k27.vercel.app/api/wish?to=Sam&from=Rafi&template=serene', {
        headers: { 'user-agent': 'WhatsApp/2.26.1' },
      }),
    );
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain('property="og:title" content="Dear Sam, Happy New Year 2027! ✨"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('May 2027 meet you gently');
    expect(html).not.toContain('property="og:image"');
    expect(html).toContain('https://new-year2k27.vercel.app/?to=Sam&amp;from=Rafi&amp;template=serene#wishes');
  });

  it('redirects people who open the shared preview to the personalized site card', async () => {
    const response = await wishPreview.fetch(
      new Request('https://new-year2k27.vercel.app/api/wish?to=Sam&template=golden', {
        headers: { 'user-agent': 'Mozilla/5.0' },
      }),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(
      'https://new-year2k27.vercel.app/?to=Sam&template=golden#wishes',
    );
  });

  it('escapes preview content and sanitizes names from shared URLs', async () => {
    const response = await wishPreview.fetch(
      new Request('https://new-year2k27.vercel.app/api/wish?to=%3Cscript%3Ealert(1)%3C%2Fscript%3E', {
        headers: { 'user-agent': 'WhatsApp/2.26.1' },
      }),
    );
    const html = await response.text();

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('property="og:title"');
  });
});
