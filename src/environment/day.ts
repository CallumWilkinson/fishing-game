const daySeconds = 60 * 60;
const phases = ['dawn', 'day', 'dusk', 'night'] as const;
export type Phase = (typeof phases)[number];

export function daylightAt(activeSeconds: number) {
  if (!Number.isFinite(activeSeconds)) throw new Error('Environment time must be finite');
  const second = ((activeSeconds % daySeconds) + daySeconds) % daySeconds;
  const quarter = daySeconds / phases.length;
  const index = Math.floor(second / quarter);
  const fraction = (second % quarter) / quarter;
  return {
    second,
    from: phases[index]!,
    to: phases[(index + 1) % phases.length]!,
    blend: fraction * fraction * (3 - 2 * fraction),
  };
}

// A fixed preview instant uses the same world, renderer and controls as the live view.
export function fixedPreviewTime(search: string) {
  const value = new URLSearchParams(search).get('previewTime');
  if (value === null || value.trim() === '') return undefined;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 && seconds <= daySeconds ? seconds : undefined;
}
