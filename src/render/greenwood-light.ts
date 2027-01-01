import { Color } from 'three';
import { daylightAt, type Phase } from '../environment/day';

function palette(
  horizon: string,
  zenith: string,
  lakeNear: string,
  lakeFar: string,
  reflection: string,
  ambient: string,
  ambientIntensity: number,
  sun: string,
  sunIntensity: number,
  disc: string,
  discX: number,
  discY: number,
) {
  return {
    horizon: new Color(horizon),
    zenith: new Color(zenith),
    lakeNear: new Color(lakeNear),
    lakeFar: new Color(lakeFar),
    reflection: new Color(reflection),
    ambient: new Color(ambient),
    ambientIntensity,
    sun: new Color(sun),
    sunIntensity,
    disc: new Color(disc),
    discX,
    discY,
  };
}

const palettes: Record<Phase, ReturnType<typeof palette>> = {
  dawn: palette(
    '#f2dfbe',
    '#719ab7',
    '#306d71',
    '#83b0ac',
    '#e8c894',
    '#e3edff',
    1.25,
    '#ffdfb5',
    1.6,
    '#fff5cd',
    -22,
    19,
  ),
  day: palette(
    '#d7ebe4',
    '#5e9dce',
    '#2e8592',
    '#9bc9cd',
    '#e5f4df',
    '#ecf7ff',
    1.55,
    '#fff3d6',
    1.9,
    '#fff9dd',
    0,
    48,
  ),
  dusk: palette(
    '#f1b48b',
    '#8c779e',
    '#3d6975',
    '#bd9a9c',
    '#f6be85',
    '#bdcfe6',
    1.15,
    '#ffc38c',
    1.4,
    '#ffdcad',
    24,
    15,
  ),
  night: palette(
    '#263e59',
    '#101f3e',
    '#142e42',
    '#375670',
    '#8cadce',
    '#89b4eb',
    0.75,
    '#a4caff',
    0.65,
    '#c8e2ff',
    -8,
    35,
  ),
};

export function createDaylight() {
  const light = palette('#000', '#000', '#000', '#000', '#000', '#000', 0, '#000', 0, '#000', 0, 0);
  const colourFields = [
    'horizon',
    'zenith',
    'lakeNear',
    'lakeFar',
    'reflection',
    'ambient',
    'sun',
    'disc',
  ] as const;
  const numberFields = ['ambientIntensity', 'sunIntensity', 'discX', 'discY'] as const;

  function update(seconds: number) {
    const phase = daylightAt(seconds);
    const from = palettes[phase.from];
    const to = palettes[phase.to];
    for (const field of colourFields) light[field].copy(from[field]).lerp(to[field], phase.blend);
    for (const field of numberFields)
      light[field] = from[field] + (to[field] - from[field]) * phase.blend;
    return light;
  }

  return update;
}
