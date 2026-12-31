import { describe, expect, it } from 'vitest';
import { selectQualityProfile } from './fireworks';

describe('selectQualityProfile', () => {
  it('uses the high tier for a capable desktop', () => {
    const profile = selectQualityProfile({
      width: 1440,
      coarsePointer: false,
      deviceMemory: 8,
      cores: 8,
      saveData: false,
      reducedMotion: false,
    });
    expect(profile.tier).toBe('high');
    expect(profile.maxParticles).toBeGreaterThan(1000);
    expect(profile.dprCap).toBe(2);
  });

  it('steps down on phones, coarse pointers and mid-range devices', () => {
    const phone = selectQualityProfile({ width: 390, coarsePointer: true });
    expect(phone.tier).toBe('medium');
    expect(phone.maxParticles).toBeLessThanOrEqual(450);
    expect(phone.maxSparks).toBeLessThanOrEqual(100);
    expect(phone.dprCap).toBe(1.5);
    expect(selectQualityProfile({ width: 768, coarsePointer: false }).tier).toBe('medium');
    expect(selectQualityProfile({ width: 1440, coarsePointer: false, cores: 4 }).tier).toBe('medium');
    expect(selectQualityProfile({ width: 1440, coarsePointer: false, deviceMemory: 4 }).tier).toBe(
      'medium',
    );
  });

  it('uses the low tier on very small, constrained or data-saver devices', () => {
    const lowInputs = [
      { width: 340, coarsePointer: false },
      { width: 1440, coarsePointer: false, deviceMemory: 2 },
      { width: 1440, coarsePointer: false, cores: 2 },
      { width: 1440, coarsePointer: false, saveData: true },
      { width: 1440, coarsePointer: false, reducedMotion: true },
    ];
    for (const inputs of lowInputs) {
      const profile = selectQualityProfile(inputs);
      expect(profile.tier).toBe('low');
      expect(profile.maxParticles).toBeLessThanOrEqual(400);
      expect(profile.dprCap).toBeLessThanOrEqual(1.5);
    }
  });

  it('never grows budgets from low to medium to high', () => {
    const low = selectQualityProfile({ width: 340, coarsePointer: true });
    const medium = selectQualityProfile({ width: 800, coarsePointer: true });
    const high = selectQualityProfile({ width: 1600, coarsePointer: false });
    expect(low.maxParticles).toBeLessThan(medium.maxParticles);
    expect(medium.maxParticles).toBeLessThan(high.maxParticles);
    expect(low.maxSparks).toBeLessThan(medium.maxSparks);
    expect(medium.maxSparks).toBeLessThan(high.maxSparks);
  });
});
