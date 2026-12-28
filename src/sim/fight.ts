import { nextRandom } from './random';

export type Steering = -1 | 0 | 1;
type Direction = -1 | 1;
export type Fight = {
  readonly distance: number;
  readonly tension: number;
  readonly stamina: number;
  readonly slackSteps: number;
  readonly running: boolean;
  readonly direction: Direction;
  readonly remainingSteps: number;
  readonly reeling: boolean;
  readonly steering: Steering;
};

type Outcome = 'line-break' | 'escape' | 'caught';

export function movement(
  randomState: number,
  running: boolean,
): Pick<Fight, 'running' | 'direction' | 'remainingSteps'> {
  return {
    running,
    direction: (randomState >>> 24) % 2 === 0 ? -1 : 1,
    remainingSteps: (running ? 60 : 90) + (randomState % 31),
  };
}

// Distance, stamina and tension are integer simulation units, not physical measurements.
export function startFight(seed: number) {
  const randomState = nextRandom(seed);
  const fight: Fight = {
    distance: 1000,
    tension: 40,
    stamina: 260,
    slackSteps: 0,
    ...movement(randomState, false),
    reeling: false,
    steering: 0,
  };
  return { fight, randomState };
}

function nextTension(fight: Fight): number {
  if (!fight.reeling) return Math.max(0, fight.tension - 1);
  if (fight.running) return fight.tension + 2;
  return fight.tension + Math.sign(50 - fight.tension);
}

function outcome(fight: Fight): Outcome | undefined {
  // A lost fish cannot be landed, even if it reaches shore on the same step.
  if (fight.tension >= 100) return 'line-break';
  if (fight.slackSteps >= 120) return 'escape';
  if (fight.distance <= 20 && fight.stamina === 0) return 'caught';
}

export function advanceFight(fight: Fight, seed: number) {
  const tension = nextTension(fight);
  const pull = fight.running ? (fight.steering === -fight.direction ? 1 : 3) : 0;
  const updated: Fight = {
    ...fight,
    distance: Math.max(0, fight.distance + pull - (fight.reeling ? 5 : 0)),
    tension,
    stamina: Math.max(0, fight.stamina - (tension >= 20 && tension <= 75 ? 1 : 0)),
    slackSteps: tension <= 5 ? fight.slackSteps + 1 : 0,
    remainingSteps: fight.remainingSteps - 1,
  };
  const result = outcome(updated);
  if (result || updated.remainingSteps > 0) {
    return { fight: updated, randomState: seed, outcome: result, changedMovement: false };
  }
  const randomState = nextRandom(seed);
  return {
    fight: { ...updated, ...movement(randomState, !fight.running) },
    randomState,
    outcome: undefined,
    changedMovement: true,
  };
}
