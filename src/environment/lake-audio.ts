import type { AmbienceGraph } from './ambience';

// Original procedural nature sounds, not music or sampled recordings.
// Generate the buffers only after the player explicitly enables ambience.
const sampleRate = 22050;

function noise(context: AudioContext) {
  const buffer = context.createBuffer(1, sampleRate * 4, sampleRate);
  const samples = buffer.getChannelData(0);
  let state = 12483;
  for (let i = 0; i < samples.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    samples[i] = (state / 0x100000000) * 2 - 1;
  }
  return buffer;
}

function wildlife(context: AudioContext) {
  const buffer = context.createBuffer(1, sampleRate * 22, sampleRate);
  const samples = buffer.getChannelData(0);
  // Sparse short, enveloped bird-like sweeps separated by long quiet intervals.
  for (const [start, duration, base, sweep] of [
    [4.5, 0.18, 2200, 1250],
    [5.1, 0.12, 3100, -900],
    [15.8, 0.22, 1700, 800],
  ] as const) {
    const count = Math.floor(duration * sampleRate);
    const offset = Math.floor(start * sampleRate);
    for (let i = 0; i < count; i++) {
      const time = i / sampleRate;
      const envelope = Math.sin((Math.PI * time) / duration) ** 2;
      const phase = 2 * Math.PI * (base * time + (sweep * time * time) / (2 * duration));
      samples[offset + i] = Math.sin(phase) * envelope * 0.35;
    }
  }
  return buffer;
}

function loop(
  context: AudioContext,
  target: AudioNode,
  buffer: AudioBuffer,
  filterType: BiquadFilterType,
  frequency: number,
  gain: number,
  offset = 0,
) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = frequency;
  filter.Q.value = 0.5;
  const level = context.createGain();
  level.gain.value = gain;
  source.connect(filter).connect(level).connect(target);
  source.start(0, offset);
  return source;
}

export function createLakeAudio(): AmbienceGraph {
  const context = new AudioContext();
  try {
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    const texture = noise(context);
    const sources = [
      loop(context, master, texture, 'bandpass', 1150, 0.12),
      loop(context, master, texture, 'lowpass', 380, 0.18, 1.5),
      loop(context, master, wildlife(context), 'lowpass', 4200, 0.12),
    ];
    return {
      resume: () => context.resume(),
      suspend: () => context.suspend(),
      setGain: (gain) => {
        master.gain.value = gain;
      },
      close: () => {
        for (const source of sources) source.stop();
        master.disconnect();
        return context.close();
      },
    };
  } catch (error) {
    context.close().catch(() => {});
    throw error;
  }
}
