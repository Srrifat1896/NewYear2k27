/**
 * End-to-end celebration checks for Hello 2027.
 *
 * Runs against a development server (or any deployment with
 * VITE_ENABLE_TIME_TRAVEL=true) because the countdown tests use the built-in
 * time-travel clock (?testIn=8 / ?testIn=-10 / ?testIn=600).
 *
 * Usage:
 *   1. npm run dev            (in one terminal, default http://127.0.0.1:5173)
 *   2. npm run test:e2e       (in another terminal)
 *
 * Environment overrides:
 *   E2E_BASE_URL     default http://127.0.0.1:5173/
 *   CHROME_PATH      path to a Chrome/Chromium binary (default: Playwright channel "chrome")
 *   E2E_SCREENSHOTS  set to "0" to skip writing screenshots to e2e/artifacts
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./artifacts', import.meta.url));
const SAVE_SHOTS = process.env.E2E_SCREENSHOTS !== '0';
fs.mkdirSync(OUT, { recursive: true });

const BASE = `${(process.env.E2E_BASE_URL || 'http://127.0.0.1:5173/').replace(/\/+$/, '')}/`;
const results = [];
const isTestNoise = (text) =>
  text.includes('willReadFrequently') || text.includes('Reduced Motion enabled on your device');

function check(name, condition, detail = '') {
  results.push({ name, pass: Boolean(condition), detail: condition ? '' : String(detail).slice(0, 400) });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${condition ? '' : '  -> ' + String(detail).slice(0, 400)}`);
}

async function canvasStats(page, testId) {
  return page.evaluate((id) => {
    const c = document.querySelector(`[data-testid="${id}"]`);
    if (!c) return null;
    const ctx = c.getContext('2d');
    const img = ctx.getImageData(0, 0, c.width, c.height);
    let nonzero = 0;
    let alphaSum = 0;
    for (let p = 3; p < img.data.length; p += 4 * 11) {
      if (img.data[p] > 0) {
        nonzero++;
        alphaSum += img.data[p];
      }
    }
    return { w: c.width, h: c.height, nonzero, alphaSum };
  }, testId);
}

/** Poll until a deep-linked wish page has scrolled its preview under the header. */
async function waitForDeepLinkScroll(page, timeoutMs = 15000) {
  const started = Date.now();
  let y = 0;
  let top = 9999;
  while (Date.now() - started < timeoutMs) {
    const state = await page.evaluate(() => {
      const preview = document.querySelector('.wish-preview-col');
      return { y: window.scrollY, top: preview ? preview.getBoundingClientRect().top : 9999 };
    });
    y = Math.round(state.y);
    top = Math.round(state.top);
    // A preview resting just below a ~80px header sits around 100–160px.
    if (y > 200 && top >= 0 && top <= 300) return { y, top };
    await page.waitForTimeout(250);
  }
  return { y, top };
}

/** Poll until `selector` has settled below the fixed header (native smooth scroll). */
async function waitForSectionTop(page, selector, timeoutMs = 15000) {
  const started = Date.now();
  let top = -1;
  while (Date.now() - started < timeoutMs) {
    top = await page.locator(selector).evaluate((el) => Math.round(el.getBoundingClientRect().top));
    if (top >= 60 && top <= 170) return top;
    await page.waitForTimeout(250);
  }
  return top;
}

/** Screenshot helper that can be disabled with E2E_SCREENSHOTS=0. */
async function shot(page, name) {
  if (!SAVE_SHOTS) return;
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

let browser;
try {
  browser = await chromium.launch({
    headless: true,
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--no-sandbox', '--force-device-scale-factor=1'],
  });
} catch (error) {
  console.error('Could not launch Chrome. Set CHROME_PATH to a Chrome/Chromium binary.');
  console.error(error.message);
  process.exit(1);
}

const firstResponse = await (async () => {
  const probe = await browser.newContext();
  const page = await probe.newPage();
  try {
    const response = await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 15000 });
    return response;
  } catch {
    return null;
  } finally {
    await probe.close();
  }
})();
if (!firstResponse || !firstResponse.ok()) {
  console.error(`No site reachable at ${BASE}. Start the dev server first: npm run dev`);
  await browser.close();
  process.exit(1);
}

// ---------------------------------------------------------------------------
// 1. Countdown crossing midnight (testIn=8)
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !isTestNoise(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(`${BASE}?testIn=8`, { waitUntil: 'networkidle' });
  const badge = await page.locator('.time-travel-badge').innerText();
  check('test clock badge shows 8s before midnight', badge.includes('8s before midnight'), badge);
  const timerLabel = await page.locator('[role="timer"]').getAttribute('aria-label');
  check('countdown initial aria label shows seconds until 2027', /until New Year 2027 in Dhaka/.test(timerLabel) && /\d+ seconds/.test(timerLabel) && !/-\d/.test(timerLabel), timerLabel);
  const initialValues = await page.locator('.countdown-value').allInnerTexts();
  check('countdown displays four units', initialValues.length === 4, initialValues.join(','));
  check('countdown seconds are non-negative digits', initialValues.every((v) => /^\d+$/.test(v.trim())), initialValues.join(','));

  await shot(page, 'midnight-before');
  await page.locator('.midnight-card').waitFor({ state: 'visible', timeout: 15000 });
  check('countdown is replaced by HAPPY NEW YEAR 2027 at midnight', (await page.locator('.midnight-card').innerText()).includes('2027') && (await page.locator('.midnight-card').innerText()).toLowerCase().includes('happy new year'));
  check('countdown timer is removed at midnight', (await page.locator('[role="timer"]').count()) === 0);
  const mode = await page.locator('.mode-card').getAttribute('aria-checked');
  check('celebration mode auto-enables at midnight', mode === 'true', mode);
  const bannerVisible = await page.locator('.midnight-banner').isVisible();
  check('midnight banner is announced', bannerVisible);
  await page.waitForTimeout(1500);
  const fw = await canvasStats(page, 'fireworks-canvas');
  const cf = await canvasStats(page, 'confetti-canvas');
  check('finale fireworks are drawn on the fireworks canvas', fw && fw.nonzero > 50, JSON.stringify(fw));
  check('finale confetti is drawn on the confetti canvas', cf && cf.nonzero > 20, JSON.stringify(cf));
  await shot(page, 'midnight-after');
  check('no console errors/warnings during midnight crossing', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------------------------------------------------------------------------
// 2. Already past midnight (testIn=-10)
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !isTestNoise(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(`${BASE}?testIn=-10`, { waitUntil: 'networkidle' });
  await page.locator('.midnight-card').waitFor({ state: 'visible', timeout: 5000 });
  const cardText = await page.locator('.midnight-card').innerText();
  check('after-midnight load shows HAPPY NEW YEAR 2027 immediately', /happy new year/i.test(cardText) && cardText.includes('2027'), cardText);
  check('after-midnight load never shows negative values', !/-\d/.test(cardText), cardText);
  check('after-midnight load triggers celebration mode', (await page.locator('.mode-card').getAttribute('aria-checked')) === 'true');
  await page.waitForTimeout(1400);
  const fw = await canvasStats(page, 'fireworks-canvas');
  check('after-midnight load starts finale fireworks', fw && fw.nonzero > 30, JSON.stringify(fw));
  check('no console errors/warnings after-midnight', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------------------------------------------------------------------------
// 3. Personalised deep link + hostile URL parameters
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !isTestNoise(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(`${BASE}?to=Ayesha%20Rahman&from=Rafiq&template=golden#wishes`, { waitUntil: 'networkidle' });
  await page.locator('#wish-to').waitFor({ state: 'visible', timeout: 10000 });
  check('URL personalization prefills recipient', (await page.locator('#wish-to').inputValue()) === 'Ayesha Rahman');
  check('URL personalization prefills sender', (await page.locator('#wish-from').inputValue()) === 'Rafiq');
  check('URL personalization selects golden template', (await page.locator('.template-option.is-selected').innerText()).includes('Golden Hour'));
  const cardText = await page.locator('.wish-card').innerText();
  check('shared card shows recipient, body and signature', cardText.includes('Ayesha Rahman') && cardText.includes('golden hours') && cardText.includes('Rafiq'), cardText.replace(/\n/g, ' '));
  const arrival = await page.locator('.wish-arrival').count();
  check('arrival notice is shown for shared link', arrival === 1);
  const deepLink = await waitForDeepLinkScroll(page);
  check('shared link scrolls the preview clear of the fixed header', deepLink.y > 300 && deepLink.top >= 72 && deepLink.top <= 300, JSON.stringify(deepLink));
  check('share URL drops test-only flags', !(await page.locator('.share-link__url').innerText()).includes('testIn'));

  // Copy greeting
  await page.getByRole('button', { name: /Copy greeting/i }).click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check('Copy greeting writes the greeting to clipboard', clip.includes('Dear Ayesha Rahman,') && clip.includes('Rafiq'), clip.slice(0, 120));
  check('Copy greeting shows copied feedback', (await page.getByRole('button', { name: /Copied!/i }).count()) === 1);

  await page.getByRole('button', { name: /^Copy link/i }).click();
  await page.waitForTimeout(300);
  const clipLink = await page.evaluate(() => navigator.clipboard.readText());
  check('Copy link copies the personalized URL', clipLink.includes('to=Ayesha') && clipLink.includes('from=Rafiq') && clipLink.includes('template=golden'), clipLink);

  // WhatsApp opens wa.me
  const [popup] = await Promise.all([
    context.waitForEvent('page', { timeout: 5000 }),
    page.getByRole('button', { name: /WhatsApp/i }).click(),
  ]);
  const waUrl = popup.url();
  const whatsAppText = new URL(waUrl).searchParams.get('text') || '';
  const whatsAppWishUrl = new URL(whatsAppText);
  check('WhatsApp button opens with only a personalized wish-preview link',
    /^https:\/\/(wa\.me\/\?text=|api\.whatsapp\.com\/send\/\?text=)/.test(waUrl) &&
      whatsAppWishUrl.pathname === '/api/wish' &&
      whatsAppWishUrl.searchParams.get('to') === 'Ayesha Rahman' &&
      !whatsAppText.includes('Dear Ayesha Rahman,'),
    waUrl);
  await popup.close();

  // Native share fallback -> copies combined message
  const shareBtn = page.getByRole('button', { name: /Share this wish/i });
  check('native share button exists', (await shareBtn.count()) === 1, await shareBtn.count());
  check('no console errors/warnings on shared link', errors.length === 0, errors.join(' | '));
  await shot(page, 'wish-shared');
  await context.close();
}

// ---------------------------------------------------------------------------
// 4. XSS URL params
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push(d.message()); await d.dismiss(); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  const payload = encodeURIComponent('<img src=x onerror=alert(1)><script>alert(2)</script>');
  await page.goto(`${BASE}?to=${payload}&from=${payload}&template=${encodeURIComponent('"><svg onload=alert(3)>')}#wishes`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  check('XSS URL params do not execute dialogs', dialogs.length === 0, dialogs.join(','));
  check('XSS URL params inject no img/svg elements into the card', (await page.locator('.wish-card img, .wish-card script, .wish-card svg[onload]').count()) === 0);
  const cardText = await page.locator('.wish-card').innerText();
  check('XSS payload is rendered as harmless text', !cardText.includes('<img') && !cardText.includes('<script') && cardText.length > 40, cardText.slice(0, 80));
  check('unknown template falls back to Starlit', (await page.locator('.template-option.is-selected').innerText()).includes('Starlit'));
  check('no console errors with XSS payload', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------------------------------------------------------------------------
// 5. Form editing, generation, controls, canvas interactions
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !isTestNoise(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(`${BASE}?testIn=600`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  // Controls in celebration console
  await page.locator('#celebrate').scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await page.getByRole('radio', { name: /Spectacular/ }).click();
  check('intensity selection updates radio state', (await page.getByRole('radio', { name: /Spectacular/ }).getAttribute('aria-checked')) === 'true');
  await page.getByRole('radio', { name: /Spectacular/ }).press('ArrowLeft');
  check('arrow keys move intensity selection', (await page.getByRole('radio', { name: /Festive/ }).getAttribute('aria-checked')) === 'true');

  await page.getByRole('button', { name: /Launch a firework/i }).click();
  await page.waitForTimeout(1300);
  let fw = await canvasStats(page, 'fireworks-canvas');
  check('Launch a firework draws particles on the canvas', fw && fw.nonzero > 25, JSON.stringify(fw));

  await page.getByRole('button', { name: /Confetti burst/i }).click();
  await page.waitForTimeout(700);
  let cf = await canvasStats(page, 'confetti-canvas');
  check('Confetti burst draws pieces on the confetti canvas', cf && cf.nonzero > 20, JSON.stringify(cf));

  // Pause
  await page.getByRole('button', { name: /Pause animations/i }).first().click();
  await page.waitForTimeout(150);
  check('Pause sets aria-pressed and pauses app', (await page.locator('.app.is-paused').count()) === 1 && (await page.locator('.header-controls .control-pill').nth(1).getAttribute('aria-pressed')) === 'true');
  const pausedA = await canvasStats(page, 'fireworks-canvas');
  await page.waitForTimeout(700);
  const pausedB = await canvasStats(page, 'fireworks-canvas');
  check('Pause freezes the fireworks canvas', pausedA.alphaSum === pausedB.alphaSum, `${JSON.stringify(pausedA)} -> ${JSON.stringify(pausedB)}`);
  await page.locator('.header-controls .control-pill').nth(1).click();
  await page.waitForTimeout(100);
  check('Resume clears paused state', (await page.locator('.app.is-paused').count()) === 0);

  // Sound
  const soundPressed = await page.locator('.header-controls .control-pill').first().getAttribute('aria-pressed');
  check('Sound is enabled by default', soundPressed === 'true', soundPressed);
  await page.getByRole('button', { name: /Mute celebration sound/i }).click();
  await page.waitForTimeout(200);
  check('Sound toggle mutes again', (await page.locator('.header-controls .control-pill').first().getAttribute('aria-pressed')) === 'false');
  await page.getByRole('button', { name: /Turn on celebration sound/i }).click();
  await page.waitForTimeout(200);
  check('Sound toggle turns on again', (await page.locator('.header-controls .control-pill').first().getAttribute('aria-pressed')) === 'true');

  // Celebration mode
  await page.locator('.mode-card').click();
  await page.waitForTimeout(1800);
  check('Celebration mode switch turns on', (await page.locator('.mode-card').getAttribute('aria-checked')) === 'true');
  const cfMode = await canvasStats(page, 'confetti-canvas');
  check('Celebration mode triggers confetti show', cfMode && cfMode.nonzero > 10, JSON.stringify(cfMode));
  fw = await canvasStats(page, 'fireworks-canvas');
  check('Celebration mode triggers finale fireworks', fw && fw.nonzero > 25, JSON.stringify(fw));
  await page.locator('.mode-card').click();
  await page.waitForTimeout(200);
  check('Celebration mode switch turns off', (await page.locator('.mode-card').getAttribute('aria-checked')) === 'false');

  // Wish studio
  await page.locator('#wishes').scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await page.locator('#wish-to').fill('Nadia');
  const liveCard = await page.locator('.wish-card').innerText();
  check('live preview updates as the user types', liveCard.includes('Nadia') && !liveCard.includes('Friend'), liveCard.slice(0, 80));
  check('live preview is not sealed before generating', (await page.locator('.wish-seal').count()) === 0);
  await page.locator('#wish-to').fill('  <b>Nadia</b>   Rahman  ');
  await page.locator('#wish-from').fill('Sam');
  await page.getByRole('button', { name: /^Electric/ }).click();
  check('live preview reflects template changes immediately', (await page.locator('.wish-card').innerText()).includes('new energy'), 'template body missing');
  await page.locator('#wish-to').blur();
  const cleanedInput = await page.locator('#wish-to').inputValue();
  check('blurring the name field sanitizes it', cleanedInput === 'bNadia/b Rahman', cleanedInput);
  await page.getByRole('button', { name: /Generate my card/i }).click();
  await page.waitForTimeout(900);
  const generatedCard = await page.locator('.wish-card').innerText();
  check('Generate my card updates the card with the recipient', generatedCard.includes('bNadia/b Rahman') && generatedCard.includes('Sam'), generatedCard.slice(0, 90));
  check('Generate my card shows the seal', (await page.locator('.wish-seal').count()) === 1);
  const sharedUrl = await page.locator('.share-link__url').innerText();
  const pageUrl = page.url();
  check('Generate updates the address bar with shareable params', pageUrl.includes('to=bNadia') && pageUrl.includes('from=Sam') && pageUrl.includes('template=electric') && pageUrl.endsWith('#wishes'), pageUrl);
  check('share panel displays generated URL', sharedUrl.includes('to=bNadia') && sharedUrl.includes('template=electric'), sharedUrl);
  await shot(page, 'wish-generated');

  // Open sky click launches a firework
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  const before = await canvasStats(page, 'fireworks-canvas');
  await page.mouse.click(1100, 420);
  await page.waitForTimeout(550);
  const during = await canvasStats(page, 'fireworks-canvas');
  check('Clicking open sky launches a rocket/firework at that spot', during.alphaSum > 0, JSON.stringify({ before, during }));
  await shot(page, 'sky-click');

  // Keyboard L
  await page.keyboard.press('l');
  await page.waitForTimeout(450);
  const afterKey = await canvasStats(page, 'fireworks-canvas');
  check('Pressing L launches a surprise firework', afterKey.alphaSum > 0, JSON.stringify(afterKey));

  check('no console errors/warnings during interactions', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------------------------------------------------------------------------
// 6. Native Web Share path (stubbed navigator.share)
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => {
    window.__sharedPayload = null;
    navigator.share = async (payload) => { window.__sharedPayload = payload; };
  });
  const page = await context.newPage();
  await page.goto(`${BASE}?to=Ayesha&template=serene#wishes`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /Share this wish using your device/i }).click();
  await page.waitForTimeout(400);
  const payload = await page.evaluate(() => window.__sharedPayload);
  check('Share uses the Web Share API when available', payload && payload.title.includes('Ayesha') && payload.text.includes('Dear Ayesha') && payload.url.includes('to=Ayesha'), JSON.stringify(payload));
  await context.close();
}

// ---------------------------------------------------------------------------
// 7. Reduced motion
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !isTestNoise(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(`${BASE}?testIn=600`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2400);
  const autoFw = await canvasStats(page, 'fireworks-canvas');
  check('reduced motion disables automatic fireworks', autoFw && autoFw.nonzero === 0, JSON.stringify(autoFw));
  const status = await page.locator('.console__status').innerText();
  check('reduced motion status is explained in the console', /Reduced motion/i.test(status), status);
  check('celebration mode switch is disabled under reduced motion', await page.locator('.mode-card').isDisabled());
  await page.mouse.click(900, 300);
  await page.waitForTimeout(800);
  const afterSky = await canvasStats(page, 'fireworks-canvas');
  check('sky clicks do not launch under reduced motion', afterSky && afterSky.nonzero === 0, JSON.stringify(afterSky));
  await page.locator('#celebrate').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: /Launch a firework/i }).click();
  await page.waitForTimeout(1500);
  const manual = await canvasStats(page, 'fireworks-canvas');
  check('explicit Launch a firework still works under reduced motion', manual && manual.nonzero > 10, JSON.stringify(manual));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: /Celebrate now/i }).click();
  await page.waitForTimeout(700);
  const toast = await page.locator('.toast').innerText();
  check('Celebrate now gently adapts under reduced motion', /reduced motion/i.test(toast), toast);
  check('no console errors/warnings under reduced motion', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------------------------------------------------------------------------
// 8. Mobile responsiveness / overflow
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !isTestNoise(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(`${BASE}?testIn=600&to=Ayesha&from=Rafiq&template=starlit#wishes`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, iw: window.innerWidth }));
  check('mobile 390px has no horizontal overflow', overflow.sw <= overflow.cw + 1, JSON.stringify(overflow));
  const fwSize = await page.evaluate(() => { const c = document.querySelector('[data-testid="fireworks-canvas"]'); return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight, dpr: devicePixelRatio }; });
  check('mobile fireworks canvas is DPR-scaled and viewport-sized', fwSize.w === Math.round(fwSize.cw * Math.min(fwSize.dpr, 2)) && fwSize.h === Math.round(fwSize.ch * Math.min(fwSize.dpr, 2)), JSON.stringify(fwSize));
  const headerLabels = await page.locator('.control-pill__label').evaluateAll((els) => els.map((e) => getComputedStyle(e).display));
  check('mobile header controls collapse to icon buttons', headerLabels.every((d) => d === 'none'), headerLabels.join(','));
  const mobileDeepLink = await waitForDeepLinkScroll(page);
  check('mobile shared link scrolls the preview clear of the header', mobileDeepLink.y > 200 && mobileDeepLink.top >= 60 && mobileDeepLink.top <= 300, JSON.stringify(mobileDeepLink));
  // tap open sky on mobile
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.touchscreen.tap(300, 320);
  await page.waitForTimeout(700);
  const tapFw = await canvasStats(page, 'fireworks-canvas');
  check('tapping the sky on mobile launches a firework', tapFw && tapFw.nonzero > 0, JSON.stringify(tapFw));
  await shot(page, 'mobile-final-hero');
  check('no console errors/warnings on mobile', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------------------------------------------------------------------------
// 9. Header navigation anchors and skip link
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !isTestNoise(m.text())) errors.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  await page.goto(`${BASE}?testIn=600`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  for (const [label, hash, selector] of [
    ['Celebrate', '#celebrate', '#celebrate'],
    ['Wishes', '#wishes', '#wishes'],
    ['Message', '#message', '#message'],
  ]) {
    await page.locator('.primary-nav__link', { hasText: label }).click();
    const top = await waitForSectionTop(page, selector);
    check(`header link "${label}" scrolls its section below the fixed header`, page.url().endsWith(hash) && top >= 60 && top <= 170, `${page.url()} top=${top}`);
  }

  await page.locator('.brand').click();
  let backAtTop = -1;
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(250);
    backAtTop = await page.evaluate(() => Math.round(window.scrollY));
    if (backAtTop === 0) break;
  }
  check('brand link returns to the top of the night', backAtTop === 0 && page.url().endsWith('#night'), `${backAtTop} ${page.url()}`);

  // Skip link is the first tab stop and becomes visible on focus.
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const skipState = await page.evaluate(() => {
    const el = document.activeElement;
    const rect = el?.getBoundingClientRect();
    return {
      isSkip: el?.classList.contains('skip-link') ?? false,
      href: el?.getAttribute('href') ?? '',
      top: rect ? Math.round(rect.top) : -999,
      inViewport: rect ? rect.top >= 0 && rect.bottom <= window.innerHeight : false,
    };
  });
  check('first Tab focuses the visible skip link', skipState.isSkip && skipState.href === '#main' && skipState.inViewport, JSON.stringify(skipState));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const afterSkip = await page.evaluate(() => ({ hash: window.location.hash, y: Math.round(window.scrollY) }));
  check('skip link moves to the main landmark', afterSkip.hash === '#main' && afterSkip.y === 0, JSON.stringify(afterSkip));

  check('no console errors/warnings during navigation checks', errors.length === 0, errors.join(' | '));
  await context.close();
}

await browser.close();
const failed = results.filter((r) => !r.pass);
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed, ${failed.length} failed`);
if (failed.length) {
  console.log('FAILED:', failed.map((f) => f.name).join(' | '));
  process.exitCode = 1;
}
