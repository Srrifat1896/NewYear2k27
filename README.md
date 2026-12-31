# Hello 2027 — Live New Year Celebration

A production-ready, interactive New Year 2027 experience: a real-time countdown to midnight in **Dhaka (Asia/Dhaka, UTC+6)**, fireworks and confetti simulated live on HTML Canvas, a controllable celebration console, synthesized sound effects, and a personalised wish studio with shareable links.

> **Target instant:** 1 January 2027, 00:00:00 Asia/Dhaka = `2026-12-31T18:00:00Z`.
> At that instant the countdown is replaced by **HAPPY NEW YEAR 2027**, the finale fireworks launch, confetti showers fall, and celebration mode switches on.

---

## Highlights

- **Live Canvas fireworks** — no images, GIFs, videos or fake loops. Automatic rockets launch about every 0.65–1.1 seconds and bloom into five generated styles: `circular`, `ring`, `willow`, `chrysanthemum` and `multicolor`. Gravity, drag, glowing trails, flashes and particle pools are simulated frame by frame with `requestAnimationFrame`.
- **Live Canvas confetti** — rectangles, ribbons, circles and triangles with gravity, sway, tumble and rotation; radial bursts, corner cannons and top-screen showers with an adaptive particle budget.
- **Playable sky** — click or tap any open area of the page to launch a rocket at that exact spot. Keyboard users can press `L` for a surprise launch. Interactive UI controls never trigger stray fireworks.
- **Real countdown** — pure date math against the fixed UTC+6 offset, aligned to real second boundaries, clamped at zero and never negative. It recalculates from the clock on visibility changes so background tabs cannot drift.
- **Midnight show** — once Dhaka midnight arrives, the countdown becomes **HAPPY NEW YEAR 2027**, an 8-wave finale fires, confetti cannons and showers run, and a dismissible announcement appears. Opening the page after midnight shows the greeting and finale immediately.
- **Celebration console** — Gentle / Festive / Spectacular intensity (an accessible radio group with arrow-key support), continuous celebration mode, launch/confetti buttons, pause/resume and synthesized sound on/off.
- **Personalised wishes** — four card moods (Starlit, Golden Hour, Electric, Serene), live preview, sanitised names, a wax-seal animation on generate, and sharing via clipboard, WhatsApp, the Web Share API (with copy fallback) and a clean personalised URL (`?to=…&from=…&template=…#wishes`).
- **Animated inspiration section** — word-by-word masked typography reveal, reduced-motion friendly.
- **Moonlit sky** — a glowing crescent moon and 88 seeded, twinkling stars sit above the city skyline.
- **Synthesized sound** — launch whooshes and explosion booms generated through the Web Audio API. Sound is enabled by default and starts on the first tap or key press, as browsers require a gesture before audible playback. Voices are throttled and capped.
- **Accessibility** — semantic landmarks, skip link, visible focus rings, labelled form fields and controls, live regions for status updates, keyboard shortcuts, pause control and full `prefers-reduced-motion` handling. Reduced motion disables auto-launch and sky-click launches while keeping explicit buttons usable.
- **Performance** — DPR-aware canvases capped by a pixel budget, adaptive quality tiers based on viewport, pointer type, memory, cores and data-saver; object pools; no per-frame React state; canvases pause when the tab is hidden; all loops, timers and listeners are cleaned up on unmount.
- **SEO & social** — descriptive title, meta description, canonical URL, Open Graph and Twitter card metadata, 1200×630 OG image, SVG favicon, Apple touch icon, web manifest, robots.txt, sitemap.xml and JSON-LD.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19 + TypeScript |
| Build | Vite 8 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) plus a custom design system in `src/styles/index.css` |
| Motion | Framer Motion |
| Graphics | HTML Canvas 2D (hand-written engines, no particle libraries) |
| Audio | Web Audio API (synthesized in `src/engine/sound.ts`) |
| Fonts | Self-hosted Bodoni Moda Variable + Manrope Variable via Fontsource |
| Tests | Vitest |

---

## Getting started

Requires Node.js 20.19+ (or 22.12+).

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # type-check + production build into dist/
npm run preview   # preview the production build at http://127.0.0.1:4173
npm test          # unit tests (Vitest), 62 checks
npm run test:e2e  # browser end-to-end checks (needs `npm run dev` running)
npm run typecheck # TypeScript project build check
```

`npm run test:e2e` drives your installed Google Chrome through `playwright-core` (no browser download). Set `CHROME_PATH` to use a different Chrome/Chromium binary, `E2E_BASE_URL` to target another URL, or `E2E_SCREENSHOTS=0` to skip saving screenshots to `e2e/artifacts/`. It requires time travel to be available on the target, so run it against `npm run dev` (or a deployment with `VITE_ENABLE_TIME_TRAVEL=true`).

---

## Testing midnight with the built-in time-travel clock

The countdown uses the real system clock in production. In development (and in any build where `VITE_ENABLE_TIME_TRAVEL=true`) you can simulate a moment around midnight through URL parameters:

| URL | Effect |
| --- | --- |
| `/?testIn=15` | Starts the clock **15 seconds before** Dhaka midnight and keeps ticking in real time. Watch it reach zero and trigger the full midnight show. |
| `/?testIn=0` | Starts exactly at midnight. |
| `/?testIn=-10` | Starts **10 seconds after** midnight. The greeting and finale appear immediately. |
| `/?testDate=2026-12-31T17:59:50Z` | Starts at an absolute ISO instant. |

- `testIn` takes precedence over `testDate` when both are valid.
- Invalid values are ignored, and relative offsets are clamped to within one year of the target.
- A small badge in the bottom-left corner shows the active test clock.
- Shared wish links always strip test parameters.
- Time travel is **disabled by default in production builds**. To test on a preview deployment, set `VITE_ENABLE_TIME_TRAVEL=true` in the Vercel project environment variables for that deployment only.

A typical local check:

```text
http://127.0.0.1:5173/?testIn=8
```

Wait a few seconds: the countdown card is replaced by **HAPPY NEW YEAR 2027**, a midnight banner appears and the finale/confetti begin.

---

## Project structure

```text
new year 2027/
├─ index.html                  # SEO/social metadata, JSON-LD, noscript fallback
├─ public/
│  ├─ favicon.svg
│  ├─ apple-touch-icon.png
│  ├─ og-image.png             # 1200×630 social preview
│  ├─ manifest.webmanifest
│  ├─ robots.txt
│  └─ sitemap.xml
├─ api/
│  └─ wish.ts                  # Personalized WhatsApp preview metadata + site redirect
├─ src/
│  ├─ main.tsx                 # Fonts, global CSS, React root
│  ├─ App.tsx                  # Orchestration: engines, state, shortcuts, overlays
│  ├─ components/
│  │  ├─ Backdrop.tsx          # Aurora, seeded stars, skyline, grain
│  │  ├─ Header.tsx            # Glass navigation, pause/sound controls, scroll progress
│  │  ├─ Hero.tsx              # HELLO, 2027 hero + countdown
│  │  ├─ Countdown.tsx         # Isolated ticking timer → HAPPY NEW YEAR 2027
│  │  ├─ CelebrationSection.tsx# Celebration console
│  │  ├─ WishesSection.tsx     # Wish studio, card preview, share actions
│  │  ├─ InspirationSection.tsx# Animated message
│  │  ├─ Footer.tsx
│  │  ├─ SectionHeading.tsx
│  │  └─ Icons.tsx
│  ├─ engine/
│  │  ├─ fireworks.ts          # Fireworks simulation, patterns, quality tiers, finale
│  │  ├─ confetti.ts           # Confetti bursts + shower emitters
│  │  └─ sound.ts              # Web Audio synthesis
│  ├─ lib/
│  │  ├─ countdown.ts          # Target instant, pure math, formatting
│  │  ├─ clock.ts              # Dev/test time-travel clock
│  │  ├─ greetings.ts          # Templates, sanitizer, greeting builder
│  │  ├─ share.ts              # URL params, clipboard, WhatsApp, Web Share
│  │  └─ cn.ts
│  └─ styles/index.css         # Design system + responsive + reduced-motion rules
├─ e2e/
│  └─ celebration.mjs          # Browser end-to-end checks (Playwright Core + local Chrome)
├─ vercel.json                 # Vite preset, SPA rewrite, cache & security headers
└─ .env.example
```

### How the pieces fit

1. **`App`** owns the two full-viewport canvases, the celebration state and engine refs. Engines are created once in an effect and destroyed on cleanup. Callbacks read a `latestRef` so long-lived listeners never capture stale state.
2. **`Countdown`** owns its per-second state, so the rest of the app does not re-render every tick. It aligns ticks to real second boundaries and emits `onMidnight` once.
3. **`FireworksEngine`** handles resize/DPR, auto-launch scheduling, click targeting, finale waves, pause, hidden-tab suspension and reduced motion. Particles and sparks are pooled and bounded by the quality profile.
4. **`ConfettiEngine`** only schedules animation frames while confetti or a shower emitter is active, then stops itself.
5. **`CelebrationSound`** is enabled by default and unlocks on the first tap or key press because browsers block audible autoplay; it suspends when muted.
6. **Sharing** is sanitized and testable: `sanitizeName` normalises Unicode, removes control/bidi/zero-width characters, strips angle brackets/backticks and caps code points; templates are allow-listed; URL builders drop unknown/test parameters. WhatsApp uses `api/wish.ts` to render personalized preview metadata, then sends clicks to the wish card.

---

## Behaviour notes

### Midnight in Dhaka

- Dhaka observes UTC+06:00 year-round with no daylight saving, so the target is computed with an explicit offset.
- In production the automatic midnight show runs once per browser session (`sessionStorage`), so refreshing after the show does not replay it endlessly. Manual buttons still work at any time.
- Under `prefers-reduced-motion`, automatic launches and the automatic midnight finale are skipped; a toast announces midnight instead. Explicit buttons still produce a single bloom or confetti burst.
- Opening a shared wish link scrolls to the personalised card.

### Pause and visibility

- Pause freezes both canvases, CSS animations and auto/rolling confetti, and exposes `aria-pressed` on the controls.
- Switching browser tabs suspends both engines' animation frames and reschedules on return.

### Privacy

No analytics, accounts, cookies or backend are used. A shared link contains only `to`, `from` and `template`; all rendering is client-side and text is never injected as HTML.

---

## Deployment to Vercel

`vercel.json` is already configured with the Vite framework preset, `npm run build`, `dist` output, SPA rewrites and sensible cache/security headers.

### Option A — Dashboard

1. Push this folder to a Git repository (GitHub/GitLab/Bitbucket).
2. In Vercel, **Add New → Project** and import the repository.
3. If this site lives in a subfolder of a larger repository, set **Root Directory** to `new year 2027`.
4. Framework preset: **Vite** (detected automatically). Build command `npm run build`, output `dist`.
5. Deploy.

### Option B — CLI

```bash
npm install -g vercel
vercel          # preview deployment
vercel --prod   # production deployment
```

### Optional environment variable

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_ENABLE_TIME_TRAVEL` | `false` | Set to `true` on a preview deployment to allow `?testIn=` / `?testDate=` testing there. Leave unset/false in production. |

### Canonical deployment domain

The canonical origin is **`https://new-year2k27.vercel.app/`**. If you change the production domain, update it in:

1. `index.html` — `<link rel="canonical">`, `og:url`, `og:image`, `twitter:image`, JSON-LD `url`/`VirtualLocation`.
2. `public/robots.txt` — `Sitemap:` URL.
3. `public/sitemap.xml` — `<loc>`.
4. `src/components/WishesSection.tsx` — the server-render fallback `baseHref` (runtime share URLs already use the visitor's actual origin).

Redeploy after updating. The OG image (`public/og-image.png`, 1200×630) can be swapped for your own artwork at the same path.

---

## Verification

- **`npm test`** (Vitest, 62 checks, no browser required) covers countdown math around the boundary (1 day before, 1 second before, final partial second, exact midnight, after midnight, clamping, formatting), time-travel resolution, greeting generation/sanitisation (XSS, controls, bidi, long/emoji names, template allow-list), personalized WhatsApp preview metadata and redirects, share URL parsing/building and fireworks quality-tier selection.
- **`npm run test:e2e`** (80 checks, needs `npm run dev` running) drives real Chrome through: auto fireworks, click/tap and keyboard launches, confetti, pause/resume freeze, sound default/toggle, intensity keyboard navigation, celebration mode, countdown crossing midnight (`?testIn=8`), post-midnight load (`?testIn=-10`), personalised URL round-trip and deep-link landing, XSS payloads, clipboard, WhatsApp wish-preview handoff, native-share stub, reduced-motion behaviour, mobile DPR scaling and horizontal-overflow checks, header anchor navigation and the skip link. It writes screenshots and `results.json` to `e2e/artifacts/` (git-ignored).
- **Production smoke test** was run against `npm run preview`: build output loads without 404s or console warnings, test-clock flags are ignored, metadata/JSON-LD are present, auto fireworks render, Celebrate Now, wish generation, copy-link and shared-link round-trip all work.

---

## Licence

Personal / portfolio project. Fonts are self-hosted through Fontsource under their respective open-source licences.
