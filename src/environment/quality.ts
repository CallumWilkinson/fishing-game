export type Detail = 'low' | 'medium' | 'high';
export type Shadow = 'off' | 'soft' | 'high';
export type Reflection = 'off' | 'low' | 'high';
export type Preset = 'low' | 'medium' | 'high' | 'ultra';

export type VisualQuality = {
  shadows: Shadow;
  reflections: Reflection;
  vegetation: Detail;
  water: Detail;
};

const profiles: Record<Preset, VisualQuality & { pixelRatio: number }> = {
  low: { shadows: 'off', reflections: 'off', vegetation: 'low', water: 'low', pixelRatio: 0.75 },
  medium: {
    shadows: 'off',
    reflections: 'low',
    vegetation: 'medium',
    water: 'medium',
    pixelRatio: 1,
  },
  high: {
    shadows: 'soft',
    reflections: 'high',
    vegetation: 'high',
    water: 'medium',
    pixelRatio: 1.25,
  },
  ultra: {
    shadows: 'high',
    reflections: 'high',
    vegetation: 'high',
    water: 'high',
    pixelRatio: 1.5,
  },
};

type Capabilities = { cores?: number; memory?: number; width: number; height: number };

export function automaticPreset({ cores, memory, width, height }: Capabilities): Preset {
  if ((cores !== undefined && cores <= 4) || (memory !== undefined && memory <= 4)) return 'low';
  if ((cores ?? 0) >= 8 && (memory ?? 0) >= 8 && Math.min(width, height) >= 600) return 'high';
  return 'medium';
}

export function qualityProfile(preset: Preset) {
  return { ...profiles[preset] };
}

export function renderRatio(preset: Preset, deviceRatio: number, scale: number, battery: boolean) {
  const base = Math.min(Math.max(0.5, deviceRatio), profiles[preset].pixelRatio);
  return Math.min(battery ? 0.75 : base, base) * Math.min(1, Math.max(0.5, scale));
}

// The adaptive controller samples only rendered frame intervals. Two sustained
// slow windows reduce the scale; three fast windows raise it more cautiously.
// A two-window cooldown prevents immediate reversal after resizing the buffer.
export function createAdaptiveResolution() {
  let scale = 1;
  let sum = 0;
  let count = 0;
  let slow = 0;
  let fast = 0;
  let cooldown = 0;

  function reset() {
    scale = 1;
    sum = count = slow = fast = cooldown = 0;
  }

  function sample(frameMs: number, targetMs = 1000 / 60) {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return scale;
    sum += Math.min(250, frameMs);
    count++;
    if (count < 12) return scale;
    const mean = sum / count;
    sum = count = 0;
    if (cooldown > 0) {
      cooldown--;
      return scale;
    }
    slow = mean > targetMs * 1.3 ? slow + 1 : 0;
    fast = mean <= targetMs * 1.05 ? fast + 1 : 0;
    if (slow >= 2 || fast >= 3) {
      const next = Math.max(0.5, Math.min(1, scale + (slow >= 2 ? -0.1 : 0.05)));
      const rounded = Math.round(next * 100) / 100;
      if (rounded !== scale) cooldown = 2;
      scale = rounded;
      slow = fast = 0;
    }
    return scale;
  }

  function interrupt() {
    sum = count = slow = fast = 0;
  }

  return { sample, reset, interrupt, scale: () => scale };
}
