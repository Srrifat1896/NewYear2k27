/**
 * Optional, fully synthesized celebration audio (Web Audio API).
 *
 * No audio context is created until enable() is called from an explicit user
 * gesture, so nothing can autoplay. A single noise buffer is reused, voices are
 * throttled and capped, and every node disconnects itself when it finishes.
 */

type AudioContextConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const candidate =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;
  return candidate ?? null;
}

const MASTER_VOLUME = 0.55;

export class CelebrationSound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = false;
  private destroyed = false;
  private activeExplosions = 0;
  private lastLaunchAt = 0;
  private lastExplosionAt = 0;

  isEnabled(): boolean {
    return this.enabled;
  }

  /** Must be called from a user gesture (click/key press). */
  async enable(): Promise<boolean> {
    if (this.destroyed) return false;

    const Constructor = getAudioContextConstructor();
    if (!Constructor) return false;

    try {
      if (!this.context) {
        const context = new Constructor();
        const master = context.createGain();
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 22;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.24;

        master.gain.value = 0.0001;
        master.connect(compressor);
        compressor.connect(context.destination);

        this.context = context;
        this.master = master;
        this.noiseBuffer = this.createNoiseBuffer(context);
      }

      if (this.context.state === 'suspended') {
        await this.context.resume();
      }
      if (this.destroyed) return false;
      if (this.context.state !== 'running') return false;

      const now = this.context.currentTime;
      this.master?.gain.cancelScheduledValues(now);
      this.master?.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master?.gain.exponentialRampToValueAtTime(MASTER_VOLUME, now + 0.12);
      this.enabled = true;
      return true;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  disable(): void {
    this.enabled = false;
    if (this.context && this.master) {
      const now = this.context.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    }
  }

  async setEnabled(enabled: boolean): Promise<boolean> {
    if (enabled) return this.enable();
    this.disable();
    return true;
  }

  destroy(): void {
    this.destroyed = true;
    this.enabled = false;
    const context = this.context;
    this.context = null;
    this.master = null;
    this.noiseBuffer = null;
    if (context) {
      void context.close().catch(() => undefined);
    }
  }

  /** A soft upward whoosh that follows a rocket. */
  playLaunch(power = 1): void {
    const context = this.context;
    const master = this.master;
    const buffer = this.noiseBuffer;
    if (!this.enabled || !context || !master || !buffer || context.state !== 'running') return;

    const now = context.currentTime;
    if (now - this.lastLaunchAt < 0.085) return;
    this.lastLaunchAt = now;

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.9 + Math.random() * 0.25;

    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.85;
    filter.frequency.setValueAtTime(360, now);
    filter.frequency.exponentialRampToValueAtTime(1900 + 240 * power, now + 0.42);

    const gain = context.createGain();
    const peak = 0.028 * (0.8 + power * 0.25);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now, Math.random() * 0.4, 0.56);
    source.stop(now + 0.58);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  /** A low boom with airy crackle, varied by firework style. */
  playExplosion(power = 1, style: string = 'circular'): void {
    const context = this.context;
    const master = this.master;
    const buffer = this.noiseBuffer;
    if (!this.enabled || !context || !master || !buffer || context.state !== 'running') return;
    if (this.activeExplosions >= 3) return;

    const now = context.currentTime;
    if (now - this.lastExplosionAt < 0.11) return;
    this.lastExplosionAt = now;
    this.activeExplosions += 1;

    const isWillow = style === 'willow';
    const isRing = style === 'ring';
    const safePower = Math.min(1.5, Math.max(0.7, power));
    const boomDuration = isWillow ? 0.8 : isRing ? 0.42 : 0.62;

    // Low thump
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    const startFrequency = (isRing ? 150 : 118) * (0.9 + safePower * 0.12);
    const endFrequency = isRing ? 48 : 34;
    oscillator.frequency.setValueAtTime(startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + boomDuration);

    const boomGain = context.createGain();
    const boomPeak = (isWillow ? 0.13 : 0.18) * safePower;
    boomGain.gain.setValueAtTime(0.0001, now);
    boomGain.gain.exponentialRampToValueAtTime(boomPeak, now + 0.016);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + boomDuration + 0.08);

    oscillator.connect(boomGain);
    boomGain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + boomDuration + 0.12);

    // Airy body of the burst
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.playbackRate.value = 0.85 + Math.random() * 0.25;

    const noiseFilter = context.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.Q.value = 0.6;
    noiseFilter.frequency.setValueAtTime(isWillow ? 1400 : 2400, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(320, now + 0.56);

    const noiseGain = context.createGain();
    const noisePeak = (isWillow ? 0.055 : 0.07) * safePower;
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.exponentialRampToValueAtTime(noisePeak, now + 0.025);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.64);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start(now, Math.random() * 0.5);
    noise.stop(now + 0.68);

    // Delicate high sparkle for rings and willows.
    if (isRing || isWillow) {
      const sparkle = context.createBufferSource();
      sparkle.buffer = buffer;
      sparkle.playbackRate.value = 1.3;

      const sparkleFilter = context.createBiquadFilter();
      sparkleFilter.type = 'bandpass';
      sparkleFilter.Q.value = 0.9;
      sparkleFilter.frequency.setValueAtTime(isWillow ? 3200 : 4200, now + 0.05);
      sparkleFilter.frequency.exponentialRampToValueAtTime(1900, now + 0.55);

      const sparkleGain = context.createGain();
      sparkleGain.gain.setValueAtTime(0.0001, now);
      sparkleGain.gain.exponentialRampToValueAtTime(0.026 * safePower, now + 0.09);
      sparkleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

      sparkle.connect(sparkleFilter);
      sparkleFilter.connect(sparkleGain);
      sparkleGain.connect(master);
      sparkle.start(now, Math.random() * 0.5, 0.62);
      sparkle.stop(now + 0.64);
      sparkle.onended = () => {
        sparkle.disconnect();
        sparkleFilter.disconnect();
        sparkleGain.disconnect();
      };
    }

    oscillator.onended = () => {
      oscillator.disconnect();
      boomGain.disconnect();
      noise.disconnect();
      noiseFilter.disconnect();
      noiseGain.disconnect();
      this.activeExplosions = Math.max(0, this.activeExplosions - 1);
    };
  }

  private createNoiseBuffer(context: AudioContext): AudioBuffer {
    const duration = 1.2;
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }
}
