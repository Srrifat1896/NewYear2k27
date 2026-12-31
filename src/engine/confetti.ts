/**
 * Real-time Canvas confetti engine.
 *
 * Supports radial bursts and continuous top-of-screen showers. Each piece has
 * its own velocity, gravity, drag, rotation and 3D-like tumble. The animation
 * loop only runs while pieces (or a shower emitter) are active.
 */

export interface ConfettiOptions {
  canvas: HTMLCanvasElement;
  reducedMotion?: boolean;
}

export interface ConfettiBurstOptions {
  /** Number of pieces before quality scaling. Default 64. */
  count?: number;
  /** Central direction in radians. Default points straight up (-π/2). */
  angle?: number;
  /** Half-width of the emission cone in radians. Default π * 0.9. */
  spread?: number;
  /** Velocity multiplier. Default 1. */
  power?: number;
  /** Adds a little randomness to the origin, in pixels. */
  jitter?: number;
}

export interface ConfettiShowerOptions {
  /** How long new pieces keep falling, in milliseconds. Default 2600. */
  durationMs?: number;
  /** Spawn-rate multiplier. Default 1. */
  intensity?: number;
}

type ConfettiShape = 'rect' | 'circle' | 'ribbon' | 'triangle';

interface RGB {
  css: string;
}

const COLORS: readonly RGB[] = [
  { css: '255, 86, 168' }, // pink
  { css: '72, 226, 255' }, // cyan
  { css: '170, 112, 255' }, // violet
  { css: '255, 208, 104' }, // gold
  { css: '255, 134, 78' }, // orange
  { css: '126, 240, 206' }, // mint
  { css: '255, 246, 230' }, // warm white
  { css: '255, 140, 200' }, // rose
];

const SHAPES: readonly ConfettiShape[] = ['rect', 'rect', 'ribbon', 'circle', 'triangle'];
const TAU = Math.PI * 2;
const FRAME_MS = 1000 / 60;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const rand = (min: number, max: number): number => min + Math.random() * (max - min);
const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length) % items.length];

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  width: number;
  height: number;
  rotation: number;
  rotationSpeed: number;
  flip: number;
  flipSpeed: number;
  color: string;
  shape: ConfettiShape;
  sway: number;
  swaySpeed: number;
  swayPhase: number;
  life: number;
  maxLife: number;
}

interface ShowerEmitter {
  remainingMs: number;
  accumulator: number;
  ratePerSecond: number;
}

interface ConfettiProfile {
  maxPieces: number;
  scale: number;
  showerRate: number;
}

function selectConfettiProfile(reducedMotion: boolean): ConfettiProfile {
  if (reducedMotion) {
    return { maxPieces: 90, scale: 0.5, showerRate: 9 };
  }

  const width = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const cores = typeof navigator === 'undefined' ? 8 : (navigator.hardwareConcurrency ?? 8);
  const memory =
    typeof navigator === 'undefined'
      ? 8
      : ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8);
  const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

  if (coarse || width < 900 || cores <= 4 || memory <= 4) {
    return { maxPieces: 140, scale: 0.74, showerRate: 14 };
  }
  return { maxPieces: 280, scale: 1, showerRate: 27 };
}

export class ConfettiEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  private width = 0;
  private height = 0;
  private dpr = 1;
  private profile: ConfettiProfile;

  private running = false;
  private paused = false;
  private hidden = false;
  private reducedMotion = false;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private clockMs = 0;

  private pieces: ConfettiPiece[] = [];
  private showers: ShowerEmitter[] = [];

  constructor(options: ConfettiOptions) {
    this.canvas = options.canvas;
    const context = this.canvas.getContext('2d', { alpha: true });
    if (!context) {
      throw new Error('Canvas 2D is not available in this browser.');
    }
    this.ctx = context;
    this.reducedMotion = options.reducedMotion ?? false;
    this.profile = selectConfettiProfile(this.reducedMotion);
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  start(): void {
    if (this.running) return;
    this.running = true;
    this.resize();
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleResize, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.hidden = document.hidden;
    this.wake();
  }

  destroy(): void {
    this.running = false;
    this.cancelFrame();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.pieces.length = 0;
    this.showers.length = 0;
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
      this.wake();
    }
  }

  setReducedMotion(reduced: boolean): void {
    if (this.reducedMotion === reduced) return;
    this.reducedMotion = reduced;
    this.profile = selectConfettiProfile(reduced);
    if (this.pieces.length > this.profile.maxPieces) {
      this.pieces.splice(0, this.pieces.length - this.profile.maxPieces);
    }
  }

  getPieceCount(): number {
    return this.pieces.length;
  }

  // ---------------------------------------------------------------------------
  // Public effects
  // ---------------------------------------------------------------------------

  /** A radial burst of confetti from a viewport coordinate (CSS pixels). */
  burst(x: number, y: number, options: ConfettiBurstOptions = {}): void {
    const count = Math.max(1, Math.round((options.count ?? 64) * this.profile.scale));
    const angle = options.angle ?? -Math.PI / 2;
    const spread = options.spread ?? Math.PI * 0.9;
    const power = options.power ?? 1;
    const jitter = options.jitter ?? 0;
    const sizeFactor = clamp(Math.min(this.width, this.height) / 800, 0.7, 1.1);
    const actualCount = Math.min(count, this.profile.maxPieces);

    this.makeRoom(actualCount);

    for (let index = 0; index < actualCount; index += 1) {
      const direction = angle + rand(-spread, spread);
      const speed = rand(4.5, 15) * power * sizeFactor;
      const shape = pick(SHAPES);
      const life = shape === 'ribbon' ? rand(130, 220) : rand(115, 200);
      const originX = clamp(x + rand(-jitter, jitter), 0, this.width);
      const originY = clamp(y + rand(-jitter, jitter), 0, this.height);
      const isStreamer = shape === 'ribbon';

      this.pieces.push({
        x: originX,
        y: originY,
        vx: Math.cos(direction) * speed + rand(-1.2, 1.2),
        vy: Math.sin(direction) * speed + rand(-1.4, 0.4),
        gravity: rand(0.15, 0.22),
        drag: rand(0.982, 0.988),
        width: shape === 'circle' ? rand(5, 9) : isStreamer ? rand(4, 6.5) : rand(5, 9),
        height: isStreamer ? rand(24, 42) : shape === 'circle' ? rand(5, 9) : rand(8, 15),
        rotation: Math.random() * TAU,
        rotationSpeed: rand(-0.22, 0.22),
        flip: Math.random() * TAU,
        flipSpeed: rand(0.08, 0.24) * (Math.random() < 0.5 ? -1 : 1),
        color: pick(COLORS).css,
        shape,
        sway: rand(0.08, 0.3),
        swaySpeed: rand(0.002, 0.0045),
        swayPhase: Math.random() * TAU,
        life,
        maxLife: life,
      });
    }

    this.wake();
  }

  /** Starts a natural shower of confetti from the top of the viewport. */
  shower(options: ConfettiShowerOptions = {}): void {
    const durationMs = clamp(options.durationMs ?? 2600, 300, 9000);
    const intensity = clamp(options.intensity ?? 1, 0.4, 2.2);

    // Keep at most three overlapping emitters so repeated taps stay bounded.
    if (this.showers.length >= 3) this.showers.shift();
    this.showers.push({
      remainingMs: durationMs,
      accumulator: 0,
      ratePerSecond: this.profile.showerRate * intensity,
    });
    this.wake();
  }

  // ---------------------------------------------------------------------------
  // Sizing
  // ---------------------------------------------------------------------------

  private readonly handleResize = (): void => {
    this.resize();
  };

  private resize(): void {
    const cssWidth = Math.max(1, this.canvas.clientWidth || window.innerWidth || 1);
    const cssHeight = Math.max(1, this.canvas.clientHeight || window.innerHeight || 1);
    const pixelBudgetDpr = Math.sqrt(5_000_000 / (cssWidth * cssHeight));
    const dpr = Math.round(Math.max(1, Math.min(window.devicePixelRatio || 1, 2, pixelBudgetDpr)) * 100) / 100;

    this.width = cssWidth;
    this.height = cssHeight;
    this.dpr = dpr;
    this.profile = selectConfettiProfile(this.reducedMotion);

    const backingWidth = Math.round(cssWidth * dpr);
    const backingHeight = Math.round(cssHeight * dpr);
    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.clearRect(0, 0, this.width, this.height);

    if (this.pieces.length > this.profile.maxPieces) {
      this.pieces.splice(0, this.pieces.length - this.profile.maxPieces);
    }
  }

  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------

  private readonly handleVisibility = (): void => {
    this.hidden = document.hidden;
    if (this.hidden) {
      this.cancelFrame();
    } else {
      this.lastTimestamp = 0;
      this.wake();
    }
  };

  private isActive(): boolean {
    return this.pieces.length > 0 || this.showers.length > 0;
  }

  private wake(): void {
    if (!this.running || this.paused || this.hidden || this.rafId !== null) return;
    if (!this.isActive()) return;
    this.lastTimestamp = 0;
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

    if (this.isActive()) {
      this.update(deltaMs);
      this.render();
    }

    if (this.isActive()) {
      this.rafId = window.requestAnimationFrame(this.frame);
    } else {
      // Clear the final faded pixels as soon as the last piece has gone.
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  };

  private update(deltaMs: number): void {
    const frame = clamp(deltaMs / FRAME_MS, 0, 2.5);
    this.clockMs += deltaMs;

    // Shower emitters
    for (let index = this.showers.length - 1; index >= 0; index -= 1) {
      const emitter = this.showers[index];
      emitter.remainingMs -= deltaMs;
      emitter.accumulator += emitter.ratePerSecond * (deltaMs / 1000);

      while (emitter.accumulator >= 1) {
        emitter.accumulator -= 1;
        if (this.pieces.length >= this.profile.maxPieces) {
          emitter.accumulator = 0;
          break;
        }
        this.spawnShowerPiece();
      }

      if (emitter.remainingMs <= 0) {
        this.showers.splice(index, 1);
      }
    }

    // Pieces
    for (let index = this.pieces.length - 1; index >= 0; index -= 1) {
      const piece = this.pieces[index];
      piece.life -= frame;
      if (piece.life <= 0 || piece.y > this.height + 70) {
        this.pieces[index] = this.pieces[this.pieces.length - 1];
        this.pieces.pop();
        continue;
      }

      piece.vx *= 1 - (1 - piece.drag) * frame;
      piece.vy = piece.vy * (1 - (1 - piece.drag) * frame) + piece.gravity * frame;
      piece.x += (piece.vx + Math.sin(piece.swayPhase + this.clockMs * piece.swaySpeed) * piece.sway) * frame;
      piece.y += piece.vy * frame;
      piece.rotation += piece.rotationSpeed * frame;
      piece.flip += piece.flipSpeed * frame;
    }
  }

  private spawnShowerPiece(): void {
    if (this.pieces.length >= this.profile.maxPieces) return;

    const shape = pick(SHAPES);
    const isStreamer = shape === 'ribbon';
    const life = isStreamer ? rand(300, 430) : rand(260, 390);
    const width = rand(0, Math.max(1, this.width));

    this.pieces.push({
      x: width,
      y: rand(-36, -12),
      vx: rand(-1.2, 1.2),
      vy: rand(1.7, 3.7),
      gravity: rand(0.028, 0.042),
      drag: rand(0.992, 0.996),
      width: shape === 'circle' ? rand(5, 9) : isStreamer ? rand(3.8, 6) : rand(5, 9.5),
      height: isStreamer ? rand(24, 40) : shape === 'circle' ? rand(5, 9) : rand(8, 15),
      rotation: Math.random() * TAU,
      rotationSpeed: rand(-0.16, 0.16),
      flip: Math.random() * TAU,
      flipSpeed: rand(0.035, 0.09) * (Math.random() < 0.5 ? -1 : 1),
      color: pick(COLORS).css,
      shape,
      sway: rand(0.35, 1.15),
      swaySpeed: rand(0.0012, 0.003),
      swayPhase: Math.random() * TAU,
      life,
      maxLife: life,
    });
  }

  /** Guarantees room for a new burst by removing the oldest active pieces. */
  private makeRoom(count: number): void {
    const overflow = this.pieces.length + count - this.profile.maxPieces;
    if (overflow > 0) this.pieces.splice(0, overflow);
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    for (const piece of this.pieces) {
      const fraction = piece.life / piece.maxLife;
      const alpha = fraction > 0.25 ? 1 : Math.max(0, fraction / 0.25);
      if (alpha <= 0.01) continue;

      // Pieces that have fallen behind the top of the screen are clipped naturally.
      const flipScale = Math.cos(piece.flip);
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rotation);
      ctx.scale(1, Math.max(0.12, Math.abs(flipScale)) * (flipScale < 0 ? -1 : 1));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `rgb(${piece.color})`;

      switch (piece.shape) {
        case 'circle':
          ctx.beginPath();
          ctx.ellipse(0, 0, piece.width / 2, piece.height / 2, 0, 0, TAU);
          ctx.fill();
          break;
        case 'triangle':
          ctx.beginPath();
          ctx.moveTo(0, -piece.height / 2);
          ctx.lineTo(piece.width / 2, piece.height / 2);
          ctx.lineTo(-piece.width / 2, piece.height / 2);
          ctx.closePath();
          ctx.fill();
          break;
        case 'ribbon':
          ctx.beginPath();
          ctx.moveTo(-piece.width / 2, -piece.height / 2);
          ctx.lineTo(piece.width / 2, -piece.height / 2);
          ctx.lineTo(piece.width / 2, piece.height / 2);
          ctx.lineTo(-piece.width / 2, piece.height / 2);
          ctx.closePath();
          ctx.fill();
          // A bright fold line gives streamers a little dimension.
          ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
          ctx.fillRect(-piece.width / 2, -piece.height * 0.12, piece.width, piece.height * 0.16);
          break;
        case 'rect':
        default:
          ctx.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.fillRect(-piece.width / 2, -piece.height / 2, piece.width, Math.max(1, piece.height * 0.22));
          break;
      }

      ctx.restore();
    }

    ctx.globalAlpha = 1;
  }
}
