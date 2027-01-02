import { type Encounter } from './fishing';
import { nextRandom } from './random';

const randomRange = 2 ** 32;

export const lakeSpecies = [
  {
    id: 'roach',
    name: 'Roach',
    encounter: 'small',
    weight: 30,
    length: [120, 300],
    mass: [80, 500],
  },
  {
    id: 'perch',
    name: 'Perch',
    encounter: 'small',
    weight: 25,
    length: [140, 350],
    mass: [100, 900],
  },
  {
    id: 'tench',
    name: 'Tench',
    encounter: 'small',
    weight: 20,
    length: [180, 350],
    mass: [200, 800],
  },
  {
    id: 'common-carp',
    name: 'Common carp',
    encounter: 'large-common',
    weight: 15,
    length: [420, 850],
    mass: [1800, 8000],
  },
  {
    id: 'brown-trout',
    name: 'Brown trout',
    encounter: 'large-common',
    weight: 10,
    length: [350, 650],
    mass: [700, 3500],
  },
] as const satisfies readonly {
  id: string;
  name: string;
  encounter: Encounter;
  weight: number;
  length: readonly [number, number];
  mass: readonly [number, number];
}[];

type Species = (typeof lakeSpecies)[number];

export type LakeFish = {
  readonly speciesId: Species['id'];
  readonly name: Species['name'];
  readonly encounter: Encounter;
  readonly lengthMm: number;
  readonly weightGrams: number;
};

export function drawLakeFish(seed: number): { fish: LakeFish; randomState: number } {
  const speciesRandomState = nextRandom(seed);
  const speciesRoll = (speciesRandomState / randomRange) * 100;
  const sizeState = nextRandom(speciesRandomState);
  let boundary = 0;
  // The table totals 100. Pick each interval by its upper, exclusive boundary.
  const species = lakeSpecies.find((entry) => {
    boundary += entry.weight;
    return speciesRoll < boundary;
  })!;
  const size = sizeState / randomRange;
  const lengthMm = Math.floor(
    species.length[0] + size * (species.length[1] - species.length[0] + 1),
  );
  const weightGrams = Math.floor(species.mass[0] + size * (species.mass[1] - species.mass[0] + 1));
  return {
    randomState: sizeState,
    fish: {
      speciesId: species.id,
      name: species.name,
      encounter: species.encounter,
      lengthMm,
      weightGrams,
    },
  };
}
