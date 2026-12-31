/**
 * Real-time Canvas fireworks engine.
 *
 * Everything on screen is simulated here frame by frame: rockets follow
 * ballistic trajectories, explosions generate individual particles with
 * gravity, drag, velocity and fading trails, and the canvas is cleared with a
 * destination-out fade so trails persist without accumulating opaque pixels.
 */

export type FireworkStyle = 'circular' | 'ring' | 'willow' | 'chrysanthemum' | 'multicolor';
export type Intensity = 'gentle' | 'festive' | 'spectacular';
export type QualityTier = 'low' | 'medium' | 'high';

export interface QualityProfile {
  tier: QualityTier;
  maxParticles: number;
  maxSparks: number;
  dprCap: number;
  particleScale: number;
}

export interface QualityInputs {
  width: number;
  coarsePointer: boolean;
  deviceMemory?: number;
  cores?: number;
  saveData?: boolean;
  reducedMotion?: boolean;
}

/** Selects a conservative render budget for the current device. */
export function selectQualityProfile(inputs: QualityInputs): QualityProfile {
  const {
    width,
    coarsePointer,
    deviceMemory = 8,
    cores = 8,
    saveData = false,
    reducedMotion = false,
  } = inputs;

  let tier: QualityTier = 'high';
  if (
    reducedMotion ||
    saveData ||
    width < 360 ||
    deviceMemory <= 2 ||
    cores <= 2
  ) {
    tier = 'low';
  } else if (width < 900 || coarsePointer || deviceMemory <= 4 || cores <= 4) {
    tier = 'medium';
  }

  if (tier === 'high') {
    return { tier, maxParticles: 1450, maxSparks: 260, dprCap: 2, particleScale: 1 };
  }
  if (tier === 'medium') {
    return { tier, maxParticles: 440, maxSparks: 96, dprCap: 1.5, particleScale: 0.72 };
  }
  return { tier, maxParticles: 220, maxSparks: 48, dprCap: 1.25, particleScale: 0.5 };
}

export interface FireworksOptions {
  canvas: HTMLCanvasElement;
  reducedMotion?: boolean;
  onLaunch?: (power: number) => void;
  onExplosion?: (payload: { x: number; y: number; style: FireworkStyle; power: number }) => void;
}

export interface LaunchOptions {
  style?: FireworkStyle;
  power?: number;
}

interface Color {
  r: number;
  g: number;
  b: number;
  css: string;
}

function makeColor(r: number, g: number, b: number): Color {
  return { r, g, b, css: `${r}, ${g}, ${b}` };
}

const C = {
  pink: makeColor(255, 86, 168),
  rose: makeColor(255, 140, 200),
  cyan: makeColor(72, 226, 255),
  azure: makeColor(96, 148, 255),
  violet: makeColor(170, 112, 255),
  lilac: makeColor(208, 182, 255),
  gold: makeColor(255, 208, 104),
  champagne: makeColor(255, 232, 176),
  amber: makeColor(255, 170, 84),
  orange: makeColor(255, 118, 66),
  mint: makeColor(126, 240, 206),
  white: makeColor(255, 248, 236),
} as const;

type Palette = readonly Color[];

const PALETTES: readonly Palette[] = [
  [C.pink, C.rose, C.gold, C.white],
  [C.cyan, C.azure, C.violet, C.white],
  [C.violet, C.pink, C.gold, C.white],
  [C.gold, C.amber, C.champagne, C.orange],
  [C.pink, C.orange, C.gold, C.white],
  [C.mint, C.cyan, C.azure, C.white],
  [C.rose, C.violet, C.lilac, C.champagne],
];

const WILLOW_PALETTES: readonly Palette[] = [
  [C.gold, C.champagne, C.white, C.amber],
  [C.champagne, C.gold, C.amber, C.white],
  [C.lilac, C.violet, C.champagne, C.white],
];

const TAU = Math.PI * 2;
const FRAME_MS = 1000 / 60;

const BASE_INTERVALS: Record<Intensity, readonly [number, number]> = {
  gentle: [1900, 3100],
  festive: [1000, 1850],
  spectacular: [520, 1000],
};

const BASE_POWER: Record<Intensity, number> = {
  gentle: 0.86,
  festive: 1,
  spectacular: 1.13,
};

const STYLE_TABLE: Record<Intensity, readonly FireworkStyle[]> = {
  gentle: [
    'circular',
    'circular',
    'ring',
    'ring',
    'chrysanthemum',
    'chrysanthemum',
    'willow',
    'multicolor',
  ],
  festive: [
    'circular',
    'circular',
    'ring',
    'chrysanthemum',
    'chrysanthemum',
    'chrysanthemum',
    'willow',
    'willow',
    'multicolor',
    'multicolor',
    'multicolor',
  ],
  spectacular: [
    'circular',
    'ring',
    'ring',
    'chrysanthemum',
    'chrysanthemum',
    'chrysanthemum',
    'willow',
    'willow',
    'multicolor',
    'multicolor',
    'multicolor',
    'multicolor',
  ],
};

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const rand = (min: number, max: number): number => min + Math.random() * (max - min);
const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length) % items.length];

type ParticleKind = 'streak' | 'glitter';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rgb: string;
  gravity: number;
  drag: number;
  trail: number;
  twinkle: number;
  phase: number;
  kind: ParticleKind;
  /** Willow particles shed tiny falling sparks as they droop. */
  drip: boolean;
}

interface ParticleInit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: Color;
  gravity: number;
  drag: number;
  trail: number;
  twinkle?: number;
  kind?: ParticleKind;
  drip?: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rgb: string;
  gravity: number;
  drag: number;
  trail: number;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  flightTime: number;
  gravity: number;
  style: FireworkStyle;
  power: number;
  color: Color;
  sparkTimer: number;
}

interface Flash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  radius: number;
  rgb: string;
}

interface FinaleLaunch {
  atMs: number;
  xFraction: number;
  yFraction: number;
  style: FireworkStyle;
  power: number;
}

export class FireworksEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly onLaunch?: FireworksOptions['onLaunch'];
  private readonly onExplosion?: FireworksOptions['onExplosion'];

  private width = 0;
  private height = 0;
  private dpr = 1;
  private sizeScale = 1;
  private profile: QualityProfile;

  private running = false;
  private paused = false;
  private hidden = false;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private clockMs = 0;
  private trailFrames = 0;

  private intensity: Intensity = 'festive';
  private celebration = false;
  private reducedMotion = false;
  private autoTimer = 240;
  private finaleQueue: FinaleLaunch[] = [];

  private particles: Particle[] = [];
  private particlePool: Particle[] = [];
  private sparks: Spark[] = [];
  private sparkPool: Spark[] = [];
  private rockets: Rocket[] = [];
  private flashes: Flash[] = [];

  constructor(options: FireworksOptions) {
    this.canvas = options.canvas;
    const context = this.canvas.getContext('2d', { alpha: true });
    if (!context) {
      throw new Error('Canvas 2D is not available in this browser.');
    }
    this.ctx = context;
    this.onLaunch = options.onLaunch;
    this.onExplosion = options.onExplosion;
    this.reducedMotion = options.reducedMotion ?? false;
    this.profile = this.detectProfile();
  }

  // ---------------------------------------------------------------------------
  // Lifecycle & configuration
  // ---------------------------------------------------------------------------

  start(): void {
    if (this.running) return;
    this.running = true;
    this.resize();
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleResize, { passive: true });
    window.visualViewport?.addEventListener('resize', this.handleResize, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.hidden = document.hidden;
    this.lastTimestamp = 0;
    this.scheduleFrame();
  }

  destroy(): void {
    this.running = false;
    this.cancelFrame();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);

    this.particles.length = 0;
    this.particlePool.length = 0;
    this.sparks.length = 0;
    this.sparkPool.length = 0;
    this.rockets.length = 0;
    this.flashes.length = 0;
    this.finaleQueue.length = 0;

    // Release the backing store; the canvas is removed from the DOM by React.
    this.canvas.width = 0;
    this.canvas.height = 0;
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.cancelFrame();
    } else {
      this.lastTimestamp = 0;
      this.scheduleFrame();
    }
  }

  setIntensity(intensity: Intensity): void {
    if (this.intensity === intensity) return;
    this.intensity = intensity;
    this.autoTimer = Math.min(this.autoTimer, 260);
  }

  setCelebration(active: boolean): void {
    if (this.celebration === active) return;
    this.celebration = active;
    if (active) this.autoTimer = Math.min(this.autoTimer, 160);
  }

  setReducedMotion(reduced: boolean): void {
    if (this.reducedMotion === reduced) return;
    this.reducedMotion = reduced;
    this.profile = this.detectProfile();
    this.trimToBudget();
    if (!reduced) this.autoTimer = Math.min(this.autoTimer, 380);
  }

  getTier(): QualityTier {
    return this.profile.tier;
  }

  getStats(): { particles: number; sparks: number; rockets: number; tier: QualityTier } {
    return {
      particles: this.particles.length,
      sparks: this.sparks.length,
      rockets: this.rockets.length,
      tier: this.profile.tier,
    };
  }

  // ---------------------------------------------------------------------------
  // Public launch controls
  // ---------------------------------------------------------------------------

  /** Launches a rocket that blooms at a viewport coordinate (clientX / clientY). */
  launchAt(clientX: number, clientY: number, options: LaunchOptions = {}): boolean {
    if (this.rockets.length >= this.maxRockets(true)) return false;

    const targetX = clamp(clientX, 26, Math.max(26, this.width - 26));
    const targetY = clamp(clientY, 64, Math.max(64, this.height - 96));
    const startX = clamp(targetX + rand(-110, 110), 24, Math.max(24, this.width - 24));
    const startY = this.height + 12;
    const distance = Math.hypot(targetX - startX, startY - targetY);
    const flightTime = clamp(distance / 11.5, 20, 46);

    return this.spawnRocket({
      startX,
      startY,
      targetX,
      targetY,
      flightTime,
      style: options.style ?? this.pickAutoStyle(),
      power: options.power ?? rand(0.98, 1.14),
    });
  }

  /** Launches an automatically aimed firework. */
  launchRandom(options: LaunchOptions = {}): boolean {
    if (this.rockets.length >= this.maxRockets(false)) return false;
    return this.spawnRandomRocket(options);
  }

  /**
   * Schedules a large-scale, six-second finale. Launch density automatically
   * scales down on constrained devices. Calling it again replaces the queue.
   */
  triggerFinale(): void {
    const density = this.profile.tier === 'high' ? 1 : this.profile.tier === 'medium' ? 0.76 : 0.5;
    const waves: Array<{ at: number; count: number; styles: FireworkStyle[] }> = [
      { at: 60, count: 3, styles: ['multicolor', 'chrysanthemum'] },
      { at: 620, count: 3, styles: ['willow'] },
      { at: 1180, count: 4, styles: ['ring', 'circular', 'chrysanthemum'] },
      { at: 1880, count: 4, styles: ['multicolor', 'chrysanthemum'] },
      { at: 2640, count: 4, styles: ['willow', 'multicolor'] },
      { at: 3440, count: 5, styles: ['chrysanthemum', 'ring', 'circular'] },
      { at: 4320, count: 5, styles: ['multicolor', 'willow', 'chrysanthemum'] },
      { at: 5240, count: 4, styles: ['multicolor', 'willow', 'chrysanthemum'] },
    ];

    const queue: FinaleLaunch[] = [];
    for (const wave of waves) {
      const count = Math.max(2, Math.round(wave.count * density));
      for (let index = 0; index < count; index += 1) {
        const spread = (index + 0.5) / count;
        queue.push({
          atMs: this.clockMs + wave.at + rand(-50, 50),
          xFraction: clamp(0.1 + spread * 0.8 + rand(-0.05, 0.05), 0.08, 0.92),
          yFraction: rand(0.14, 0.52),
          style: pick(wave.styles),
          power: rand(1.18, 1.42),
        });
      }
    }

    queue.sort((a, b) => a.atMs - b.atMs);
    this.finaleQueue = queue;
    this.autoTimer = Math.min(this.autoTimer, 300);
  }

  // ---------------------------------------------------------------------------
  // Sizing & quality
  // ---------------------------------------------------------------------------

  private detectProfile(): QualityProfile {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;

    return selectQualityProfile({
      width: this.width || window.innerWidth || 1280,
      coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
      deviceMemory: memory,
      cores: navigator.hardwareConcurrency,
      saveData: connection?.saveData === true,
      reducedMotion: this.reducedMotion,
    });
  }

  private readonly handleResize = (): void => {
    this.resize();
  };

  private resize(): void {
    const cssWidth = Math.max(1, this.canvas.clientWidth || window.innerWidth || 1);
    const cssHeight = Math.max(1, this.canvas.clientHeight || window.innerHeight || 1);

    const previousProfile = this.profile;
    this.width = cssWidth;
    this.height = cssHeight;
    this.profile = this.detectProfile();
    if (previousProfile !== this.profile && previousProfile.tier !== this.profile.tier) {
      this.trimToBudget();
    }

    // Keep the backing store below ~6.8M pixels while still honoring DPR.
    const pixelBudgetDpr = Math.sqrt(6_800_000 / (cssWidth * cssHeight));
    const deviceDpr = window.devicePixelRatio || 1;
    const nextDpr = Math.max(1, Math.min(deviceDpr, this.profile.dprCap, pixelBudgetDpr));
    this.dpr = Math.round(nextDpr * 100) / 100;
    this.sizeScale = clamp(Math.min(cssWidth, cssHeight) / 840, 0.62, 1.12);

    const backingWidth = Math.round(cssWidth * this.dpr);
    const backingHeight = Math.round(cssHeight * this.dpr);

    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
      // Resizing clears the bitmap and resets context state.
      this.resetContext();
    } else {
      // Still ensure the transform matches after DPR rounding.
      this.resetContext();
    }
  }

  private resetContext(): void {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.trailFrames = 0;
  }

  private trimToBudget(): void {
    const { maxParticles, maxSparks } = this.profile;
    if (this.particles.length > maxParticles) {
      const removed = this.particles.splice(0, this.particles.length - maxParticles);
      for (const particle of removed) this.releaseParticle(particle);
    }
    if (this.sparks.length > maxSparks) {
      const removed = this.sparks.splice(0, this.sparks.length - maxSparks);
      for (const spark of removed) this.releaseSpark(spark);
    }
    if (this.rockets.length > this.maxRockets(true)) {
      this.rockets.length = this.maxRockets(true);
    }
  }

  // ---------------------------------------------------------------------------
  // Frame loop
  // ---------------------------------------------------------------------------

  private readonly handleVisibility = (): void => {
    this.hidden = document.hidden;
    if (this.hidden) {
      this.cancelFrame();
    } else {
      this.lastTimestamp = 0;
      this.scheduleFrame();
    }
  };

  private scheduleFrame(): void {
    if (!this.running || this.paused || this.hidden || this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(this.frame);
  }

  private cancelFrame(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly frame = (timestamp: number): void => {
    this.rafId = null;
    if (!this.running || this.paused || this.hidden) return;

    if (this.lastTimestamp === 0) this.lastTimestamp = timestamp;
    const deltaMs = clamp(timestamp - this.lastTimestamp, 0, 50);
    this.lastTimestamp = timestamp;

    const frame = this.update(deltaMs);
    this.render(frame);

    this.rafId = window.requestAnimationFrame(this.frame);
  };

  private update(deltaMs: number): number {
    const frame = clamp(deltaMs / FRAME_MS, 0, 2.5);
    this.clockMs += deltaMs;

    this.processFinaleQueue();
    this.tickAutoLaunch(deltaMs);

    // Rockets
    for (let index = this.rockets.length - 1; index >= 0; index -= 1) {
      const rocket = this.rockets[index];
      rocket.age += frame;
      rocket.vy += rocket.gravity * frame;
      rocket.x += rocket.vx * frame;
      rocket.y += rocket.vy * frame;

      rocket.sparkTimer -= frame;
      if (rocket.sparkTimer <= 0) {
        rocket.sparkTimer = rand(0.55, 1.05);
        this.addSpark({
          x: rocket.x + rand(-1.2, 1.2),
          y: rocket.y + rand(1, 4),
          vx: rocket.vx * -0.08 + rand(-0.45, 0.45),
          vy: rocket.vy * -0.07 + rand(0.25, 0.9),
          life: rand(14, 26),
          size: rand(1.1, 1.9),
          color: Math.random() < 0.45 ? C.white : rocket.color,
          gravity: 0.012,
          drag: 0.94,
          trail: 3.2,
        });
      }

      if (rocket.age >= rocket.flightTime) {
        const exploded = rocket;
        this.rockets[index] = this.rockets[this.rockets.length - 1];
        this.rockets.pop();
        this.explode(exploded);
      }
    }

    // Particles
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.life -= frame;
      if (particle.life <= 0) {
        this.releaseParticle(particle);
        this.particles[index] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }

      particle.vx *= 1 - (1 - particle.drag) * frame;
      particle.vy = particle.vy * (1 - (1 - particle.drag) * frame) + particle.gravity * frame;
      particle.x += particle.vx * frame;
      particle.y += particle.vy * frame;

      if (particle.drip && particle.life > 18 && Math.random() < 0.085 * frame) {
        this.addSpark({
          x: particle.x + rand(-1.5, 1.5),
          y: particle.y,
          vx: particle.vx * 0.16 + rand(-0.3, 0.3),
          vy: particle.vy * 0.12 + rand(0, 0.4),
          life: rand(18, 36),
          size: rand(0.9, 1.5),
          color: Math.random() < 0.5 ? C.champagne : C.gold,
          gravity: 0.026,
          drag: 0.986,
          trail: 4.5,
        });
      }
    }

    // Rocket exhaust & willow drips
    for (let index = this.sparks.length - 1; index >= 0; index -= 1) {
      const spark = this.sparks[index];
      spark.life -= frame;
      if (spark.life <= 0) {
        this.releaseSpark(spark);
        this.sparks[index] = this.sparks[this.sparks.length - 1];
        this.sparks.pop();
        continue;
      }
      spark.vx *= 1 - (1 - spark.drag) * frame;
      spark.vy = spark.vy * (1 - (1 - spark.drag) * frame) + spark.gravity * frame;
      spark.x += spark.vx * frame;
      spark.y += spark.vy * frame;
    }

    // Explosion flashes
    for (let index = this.flashes.length - 1; index >= 0; index -= 1) {
      const flash = this.flashes[index];
      flash.life -= frame;
      if (flash.life <= 0) {
        this.flashes[index] = this.flashes[this.flashes.length - 1];
        this.flashes.pop();
      }
    }

    const hasVisuals =
      this.rockets.length > 0 ||
      this.particles.length > 0 ||
      this.sparks.length > 0 ||
      this.flashes.length > 0;

    if (hasVisuals) {
      this.trailFrames = 30;
    } else if (this.trailFrames > 0) {
      this.trailFrames = Math.max(0, this.trailFrames - frame);
    }

    return frame;
  }

  private render(frame: number): void {
    const hasVisuals =
      this.rockets.length > 0 ||
      this.particles.length > 0 ||
      this.sparks.length > 0 ||
      this.flashes.length > 0;

    if (!hasVisuals && this.trailFrames <= 0) return;

    const ctx = this.ctx;
    const { width, height } = this;

    // Fade the previous frame out instead of painting an opaque background.
    // The frame-rate adjusted alpha keeps trail length consistent at 60/120 Hz.
    const fade = 1 - Math.pow(0.8, clamp(frame, 0.2, 2.5));
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0, 0, 0, ${fade})`;
    ctx.fillRect(0, 0, width, height);

    // Source-over keeps each trail's hue saturated as layers build up; additive
    // blending quickly washed dense blooms into a flat grey-white disc.
    ctx.globalCompositeOperation = 'source-over';

    // Soft radial flashes
    for (const flash of this.flashes) {
      const remaining = flash.life / flash.maxLife;
      const progress = 1 - remaining;
      const radius = flash.radius * (0.22 + 0.78 * progress);
      const alpha = remaining * remaining * 0.55;
      if (alpha <= 0.01) continue;
      const gradient = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius);
      gradient.addColorStop(0, `rgba(${flash.rgb}, ${alpha})`);
      gradient.addColorStop(0.35, `rgba(${flash.rgb}, ${alpha * 0.35})`);
      gradient.addColorStop(1, `rgba(${flash.rgb}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, radius, 0, TAU);
      ctx.fill();
    }

    // Rockets: a glowing head with a fading line for the tail.
    for (const rocket of this.rockets) {
      const tailX = rocket.x - rocket.vx * 2.2;
      const tailY = rocket.y - rocket.vy * 2.2;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(rocket.x, rocket.y);
      ctx.strokeStyle = `rgba(${rocket.color.css}, 0.85)`;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rocket.x, rocket.y, 2.2, 0, TAU);
      ctx.fillStyle = '#fffaf0';
      ctx.shadowBlur = 14;
      ctx.shadowColor = `rgba(${rocket.color.css}, 0.95)`;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
    }

    // Particles: a wide, faint glow pass under a crisp bright core.
    for (const particle of this.particles) {
      const fraction = particle.life / particle.maxLife;
      // Stay bright for the first half of the bloom, then melt away before the
      // particles slow to a stop so they never pile up into a grey core.
      let alpha = fraction > 0.6 ? 1 : Math.pow(fraction / 0.6, 1.8);
      if (particle.twinkle > 0) {
        const flicker = 0.5 + 0.5 * Math.sin(this.clockMs * 0.028 + particle.phase);
        alpha *= 1 - particle.twinkle * flicker;
      }
      if (alpha <= 0.045) continue;

      const tailX = particle.x - particle.vx * particle.trail;
      const tailY = particle.y - particle.vy * particle.trail;
      const lineWidth = Math.max(0.5, particle.size * (0.35 + 0.65 * fraction));

      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(particle.x, particle.y);

      if (particle.kind === 'streak' && particle.size >= 1.25) {
        ctx.strokeStyle = `rgba(${particle.rgb}, ${alpha * 0.13})`;
        ctx.lineWidth = lineWidth * 3.4;
        ctx.stroke();
      }

      ctx.strokeStyle = `rgba(${particle.rgb}, ${alpha})`;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }

    // Sparks & drips
    for (const spark of this.sparks) {
      const fraction = spark.life / spark.maxLife;
      const alpha = Math.pow(fraction, 1.45);
      if (alpha <= 0.035) continue;
      ctx.beginPath();
      ctx.moveTo(spark.x - spark.vx * spark.trail, spark.y - spark.vy * spark.trail);
      ctx.lineTo(spark.x, spark.y);
      ctx.strokeStyle = `rgba(${spark.rgb}, ${alpha})`;
      ctx.lineWidth = Math.max(0.6, spark.size * (0.5 + 0.5 * fraction));
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------------------
  // Launching & scheduling
  // ---------------------------------------------------------------------------

  private maxRockets(allowFinale: boolean): number {
    let base = this.intensity === 'gentle' ? 2 : this.intensity === 'festive' ? 4 : 6;
    if (this.celebration) base += 3;
    if (this.profile.tier === 'medium') base = Math.max(2, base - 1);
    if (this.profile.tier === 'low') base = Math.max(2, Math.ceil(base * 0.55));
    return allowFinale ? base + 3 : base;
  }

  private nextAutoInterval(): number {
    const [min, max] = BASE_INTERVALS[this.intensity];
    const tempo = this.celebration ? 0.45 : 1;
    const tierFactor = this.profile.tier === 'low' ? 1.25 : this.profile.tier === 'medium' ? 1.05 : 1;
    return rand(min * tempo * tierFactor, max * tempo * tierFactor);
  }

  private tickAutoLaunch(deltaMs: number): void {
    if (this.reducedMotion) return;

    this.autoTimer -= deltaMs;
    if (this.autoTimer > 0) return;

    const activeLoad = this.particles.length + this.sparks.length;
    const totalBudget = this.profile.maxParticles + this.profile.maxSparks;
    const rocketCap = this.maxRockets(this.finaleQueue.length > 0);

    if (activeLoad > totalBudget * 0.8 || this.rockets.length >= rocketCap) {
      this.autoTimer = 280;
      return;
    }

    this.autoTimer = this.nextAutoInterval();

    let volley = 1;
    const roll = Math.random();
    if (this.celebration) {
      volley = roll < 0.28 ? 3 : roll < 0.7 ? 2 : 1;
    } else if (this.intensity === 'festive') {
      volley = roll < 0.22 ? 2 : 1;
    } else if (this.intensity === 'spectacular') {
      volley = roll < 0.2 ? 3 : roll < 0.58 ? 2 : 1;
    }

    for (let index = 0; index < volley; index += 1) {
      if (this.rockets.length >= rocketCap) break;
      this.spawnRandomRocket({});
    }
  }

  private processFinaleQueue(): void {
    if (this.finaleQueue.length === 0) return;

    const cap = this.maxRockets(true);
    while (this.finaleQueue.length > 0 && this.finaleQueue[0].atMs <= this.clockMs) {
      if (this.rockets.length >= cap) break;
      const launch = this.finaleQueue.shift();
      if (!launch) break;
      const targetX = launch.xFraction * this.width;
      const targetY = launch.yFraction * this.height;
      const startX = clamp(targetX + rand(-130, 130), 24, Math.max(24, this.width - 24));
      const startY = this.height + 12;
      const flightTime = clamp((startY - targetY) / 10.5, 26, 56);
      this.spawnRocket({
        startX,
        startY,
        targetX,
        targetY,
        flightTime,
        style: launch.style,
        power: launch.power,
      });
    }
  }

  private pickAutoStyle(): FireworkStyle {
    return pick(STYLE_TABLE[this.intensity]);
  }

  private spawnRandomRocket(options: LaunchOptions): boolean {
    const style = options.style ?? this.pickAutoStyle();
    const power =
      options.power ??
      clamp(BASE_POWER[this.intensity] + (this.celebration ? 0.13 : 0) + rand(-0.06, 0.08), 0.78, 1.46);

    const targetX = rand(0.09, 0.91) * this.width;
    const targetY = rand(0.13, this.celebration ? 0.56 : 0.52) * this.height;
    const startX = clamp(targetX + rand(-170, 170), 24, Math.max(24, this.width - 24));
    const startY = this.height + 12;
    const distance = Math.hypot(targetX - startX, startY - targetY);
    const flightTime = clamp(distance / 10, 30, 62);

    return this.spawnRocket({ startX, startY, targetX, targetY, flightTime, style, power });
  }

  private spawnRocket(config: {
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    flightTime: number;
    style: FireworkStyle;
    power: number;
  }): boolean {
    const gravity = 0.06;
    const t = config.flightTime;
    const dx = config.targetX - config.startX;
    const dy = config.targetY - config.startY;
    // Ballistic launch that reaches the target at t with zero residual error.
    const vx = dx / t;
    const vy = dy / t - 0.5 * gravity * t;
    const palette = config.style === 'willow' ? pick(WILLOW_PALETTES) : pick(PALETTES);

    this.rockets.push({
      x: config.startX,
      y: config.startY,
      vx,
      vy,
      age: 0,
      flightTime: t,
      gravity,
      style: config.style,
      power: config.power,
      color: palette[0],
      sparkTimer: 0,
    });

    this.trailFrames = 30;
    this.onLaunch?.(config.power);
    return true;
  }

  // ---------------------------------------------------------------------------
  // Explosion patterns
  // ---------------------------------------------------------------------------

  private particleCount(base: number, power: number): number {
    return Math.min(
      this.profile.maxParticles,
      Math.max(24, Math.round(base * power * this.profile.particleScale)),
    );
  }

  /** Evicts the oldest particles so a new bloom always has room to be seen. */
  private ensureRoom(desired: number): void {
    const target = Math.min(desired, this.profile.maxParticles);
    const shortage = this.particles.length + target - this.profile.maxParticles;
    if (shortage <= 0) return;
    const removed = this.particles.splice(0, shortage);
    for (const particle of removed) this.releaseParticle(particle);
  }

  private explode(rocket: Rocket): void {
    const palette = rocket.style === 'willow' ? pick(WILLOW_PALETTES) : pick(PALETTES);
    const flashColor = palette[0];

    this.flashes.push({
      x: rocket.x,
      y: rocket.y,
      life: 22,
      maxLife: 22,
      radius: rand(86, 128) * this.sizeScale * (0.85 + rocket.power * 0.2),
      rgb: flashColor.css,
    });
    if (this.flashes.length > 6) this.flashes.shift();

    this.onExplosion?.({
      x: rocket.x,
      y: rocket.y,
      style: rocket.style,
      power: rocket.power,
    });

    const { x, y, vx: inheritedX, vy: inheritedY, power } = rocket;

    switch (rocket.style) {
      case 'ring':
        this.burstRing(x, y, power, palette, inheritedX, inheritedY);
        break;
      case 'willow':
        this.burstWillow(x, y, power, palette, inheritedX, inheritedY);
        break;
      case 'chrysanthemum':
        this.burstChrysanthemum(x, y, power, palette, inheritedX, inheritedY);
        break;
      case 'multicolor':
        this.burstMulticolor(x, y, power, inheritedX, inheritedY);
        break;
      case 'circular':
      default:
        this.burstCircular(x, y, power, palette, inheritedX, inheritedY);
        break;
    }
  }

  /** Filled circular peony — soft disc of light with a bright core. */
  private burstCircular(
    x: number,
    y: number,
    power: number,
    palette: Palette,
    inheritedX: number,
    inheritedY: number,
  ): void {
    const count = this.particleCount(104, power);
    this.ensureRoom(count);
    const maxSpeed = 8.4 * power * this.sizeScale;
    const colors = palette;

    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * TAU;
      const speed = maxSpeed * Math.sqrt(rand(0.04, 1));
      const glitter = Math.random() < 0.14;
      const color = glitter ? C.white : colors[Math.floor(Math.random() * colors.length)];

      this.addParticle({
        x,
        y,
        vx: Math.cos(angle) * speed + inheritedX * 0.1,
        vy: Math.sin(angle) * speed + inheritedY * 0.08,
        life: glitter ? rand(48, 84) : rand(66, 108),
        size: glitter ? rand(0.75, 1.25) : rand(1.3, 2.15),
        color,
        gravity: 0.024,
        drag: rand(0.973, 0.979),
        trail: glitter ? 2 : rand(4.5, 6.8),
        twinkle: glitter ? 0.7 : 0.14,
        kind: glitter ? 'glitter' : 'streak',
      });
    }
  }

  /** A crisp tilted ring, like a bloom seen at an angle. */
  private burstRing(
    x: number,
    y: number,
    power: number,
    palette: Palette,
    inheritedX: number,
    inheritedY: number,
  ): void {
    const count = this.particleCount(76, power);
    this.ensureRoom(count);

    const tilt = rand(0.26, 0.7);
    const rotation = Math.random() < 0.22 ? rand(1.05, 1.55) : rand(-0.42, 0.42);
    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    const ringSpeed = 8.05 * power * this.sizeScale;
    const angleOffset = Math.random() * TAU;
    const primary = palette[0];
    const secondary = palette[1] ?? palette[0];
    const highlight = palette[3] ?? C.white;

    for (let index = 0; index < count; index += 1) {
      const angle = angleOffset + (index / count) * TAU + rand(-0.014, 0.014);
      const speed = ringSpeed * rand(0.965, 1.025);
      const baseX = Math.cos(angle) * speed;
      const baseY = Math.sin(angle) * speed * tilt;
      const color = index % 9 === 0 ? highlight : index % 2 === 0 ? primary : secondary;

      this.addParticle({
        x,
        y,
        vx: baseX * cosR - baseY * sinR + inheritedX * 0.08,
        vy: baseX * sinR + baseY * cosR + inheritedY * 0.07,
        life: rand(74, 96) * (0.9 + power * 0.08),
        size: rand(1.5, 2.25),
        color,
        gravity: 0.012,
        drag: 0.975,
        trail: rand(5.6, 7.8),
        twinkle: 0.12,
        kind: 'streak',
      });
    }
  }

  /** Slow, weeping golden (or lavender) trails that arc and fall. */
  private burstWillow(
    x: number,
    y: number,
    power: number,
    palette: Palette,
    inheritedX: number,
    inheritedY: number,
  ): void {
    const count = this.particleCount(70, power);
    this.ensureRoom(count);
    const maxSpeed = 7.4 * power * this.sizeScale;

    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * TAU + rand(-0.06, 0.06);
      const speed = rand(0.58, 1) * maxSpeed;
      const isDrip = Math.random() < 0.34;
      const color = palette[Math.floor(Math.random() * palette.length)];

      this.addParticle({
        x,
        y,
        vx: Math.cos(angle) * speed + inheritedX * 0.07,
        vy: Math.sin(angle) * speed + inheritedY * 0.05 - 0.45,
        life: rand(135, 205),
        size: rand(1.55, 2.45),
        color,
        // Low drag + stronger gravity creates the characteristic drooping arc.
        gravity: rand(0.03, 0.038),
        drag: rand(0.98, 0.985),
        trail: rand(8.5, 12),
        twinkle: 0.24,
        kind: 'streak',
        drip: isDrip,
      });
    }
  }

  /** Three dense concentric layers of long-trailing sparks. */
  private burstChrysanthemum(
    x: number,
    y: number,
    power: number,
    palette: Palette,
    inheritedX: number,
    inheritedY: number,
  ): void {
    const count = this.particleCount(132, power);
    this.ensureRoom(count);
    const maxSpeed = 8.75 * power * this.sizeScale;
    const outer = palette[0];
    const middle = palette[1] ?? palette[0];
    const inner = palette[2] ?? C.white;
    const angleOffset = Math.random() * TAU;

    for (let index = 0; index < count; index += 1) {
      const layer = index % 3;
      const angle = angleOffset + (index / count) * TAU * 3 + rand(-0.07, 0.07);
      const speedFactor = layer === 0 ? rand(0.8, 1) : layer === 1 ? rand(0.53, 0.67) : rand(0.28, 0.4);
      const speed = maxSpeed * speedFactor;
      const glitter = layer === 0 && Math.random() < 0.18;
      const color = glitter ? C.white : layer === 0 ? outer : layer === 1 ? middle : inner;

      this.addParticle({
        x,
        y,
        vx: Math.cos(angle) * speed + inheritedX * 0.09,
        vy: Math.sin(angle) * speed + inheritedY * 0.07,
        life: (layer === 0 ? rand(94, 130) : layer === 1 ? rand(82, 112) : rand(66, 92)) * (0.9 + power * 0.08),
        size: glitter ? rand(0.8, 1.3) : rand(1.35, 2.2),
        color,
        gravity: 0.022,
        drag: rand(0.972, 0.976),
        trail: layer === 0 ? rand(7, 10) : rand(5.5, 8),
        twinkle: glitter ? 0.65 : 0.18,
        kind: glitter ? 'glitter' : 'streak',
      });
    }
  }

  /** Pinwheel-style wedges of different colors radiating from one center. */
  private burstMulticolor(
    x: number,
    y: number,
    power: number,
    inheritedX: number,
    inheritedY: number,
  ): void {
    const palette = pick(
      PALETTES.filter((item) => item.length >= 4),
    );
    const count = this.particleCount(128, power);
    this.ensureRoom(count);
    const maxSpeed = 8.6 * power * this.sizeScale;
    const angleOffset = Math.random() * TAU;
    const colors = palette;

    for (let index = 0; index < count; index += 1) {
      const fraction = index / count;
      const angle = angleOffset + fraction * TAU + rand(-0.065, 0.065);
      const speed = maxSpeed * Math.sqrt(rand(0.14, 1));
      const sector = Math.min(colors.length - 1, Math.floor(fraction * colors.length));
      const glitter = Math.random() < 0.13;
      const color = glitter ? C.white : colors[sector];

      this.addParticle({
        x,
        y,
        vx: Math.cos(angle) * speed + inheritedX * 0.09,
        vy: Math.sin(angle) * speed + inheritedY * 0.07,
        life: rand(76, 114) * (0.9 + power * 0.08),
        size: glitter ? rand(0.8, 1.3) : rand(1.3, 2.15),
        color,
        gravity: 0.021,
        drag: rand(0.971, 0.977),
        trail: glitter ? 2.2 : rand(5, 7.6),
        twinkle: glitter ? 0.68 : 0.16,
        kind: glitter ? 'glitter' : 'streak',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Particle pools
  // ---------------------------------------------------------------------------

  private addParticle(init: ParticleInit): void {
    if (this.particles.length >= this.profile.maxParticles) return;

    const particle = this.particlePool.pop() ?? ({} as Particle);
    particle.x = init.x;
    particle.y = init.y;
    particle.vx = init.vx;
    particle.vy = init.vy;
    particle.life = init.life;
    particle.maxLife = init.life;
    particle.size = init.size;
    particle.rgb = init.color.css;
    particle.gravity = init.gravity;
    particle.drag = init.drag;
    particle.trail = init.trail;
    particle.twinkle = init.twinkle ?? 0.15;
    particle.phase = Math.random() * TAU;
    particle.kind = init.kind ?? 'streak';
    particle.drip = init.drip ?? false;

    this.particles.push(particle);
    this.trailFrames = 30;
  }

  private releaseParticle(particle: Particle): void {
    if (this.particlePool.length < this.profile.maxParticles) {
      this.particlePool.push(particle);
    }
  }

  private addSpark(init: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    size: number;
    color: Color;
    gravity: number;
    drag: number;
    trail: number;
  }): void {
    if (this.sparks.length >= this.profile.maxSparks) return;

    const spark = this.sparkPool.pop() ?? ({} as Spark);
    spark.x = init.x;
    spark.y = init.y;
    spark.vx = init.vx;
    spark.vy = init.vy;
    spark.life = init.life;
    spark.maxLife = init.life;
    spark.size = init.size;
    spark.rgb = init.color.css;
    spark.gravity = init.gravity;
    spark.drag = init.drag;
    spark.trail = init.trail;

    this.sparks.push(spark);
    this.trailFrames = 30;
  }

  private releaseSpark(spark: Spark): void {
    if (this.sparkPool.length < this.profile.maxSparks) {
      this.sparkPool.push(spark);
    }
  }
}
