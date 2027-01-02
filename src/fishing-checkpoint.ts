import { z } from 'zod';
import { movement } from './sim/fight';
import {
  biteDelaySteps,
  castChargeSteps,
  maximumBiteSteps,
  minimumBiteSteps,
  type FishingState,
} from './sim/fishing';

const tick = z.int().nonnegative();
const id = z.int().positive();
const encounter = z.enum(['small', 'large-common']);
const cast = z.strictObject({
  id,
  direction: z.number(),
  distance: z.number().min(0).max(1),
  releasedAt: tick,
});
const fight = z.strictObject({
  distance: tick,
  tension: tick.max(99),
  stamina: tick.max(260),
  slackSteps: tick.max(119),
  running: z.boolean(),
  direction: z.union([z.literal(-1), z.literal(1)]),
  remainingSteps: id.max(120),
  reeling: z.boolean(),
  steering: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
});
const attempt = z.discriminatedUnion('phase', [
  z.strictObject({ phase: z.literal('idle') }),
  z.strictObject({ phase: z.literal('casting'), startedAt: tick }),
  z.strictObject({ phase: z.literal('waiting'), cast, biteAt: tick }),
  z.strictObject({ phase: z.literal('biting'), cast, expiresAt: tick }),
  z.strictObject({ phase: z.literal('fighting'), cast, hookedAt: tick, fight }),
  z.strictObject({ phase: z.enum(['missed', 'caught', 'line-break', 'escape']), cast }),
]);

function hasCoherentAttempt(state: FishingState): boolean {
  const { attempt, clock, nextCastId, encounter, randomState, strikeWindowSteps } = state;
  // Leave room for a subsequent cast and bite without losing integer precision.
  if (
    clock.tick > Number.MAX_SAFE_INTEGER - maximumBiteSteps - strikeWindowSteps - 1 ||
    nextCastId >= Number.MAX_SAFE_INTEGER
  )
    return false;
  if (attempt.phase === 'idle') return nextCastId === 1;
  if (attempt.phase === 'casting') return attempt.startedAt <= clock.tick;

  const { cast } = attempt;
  if (cast.id !== nextCastId - 1 || cast.releasedAt > clock.tick) return false;
  const chargedSteps = Math.round(cast.distance * castChargeSteps);
  if (cast.distance !== chargedSteps / castChargeSteps || chargedSteps > cast.releasedAt)
    return false;
  const currentCatch = state.catches.some((caught) => caught.id === cast.id);
  if (currentCatch !== (attempt.phase === 'caught')) return false;
  const biteAt = cast.releasedAt + biteDelaySteps(randomState);
  if (attempt.phase === 'waiting') {
    return attempt.biteAt === biteAt && clock.tick < biteAt && state.direction === cast.direction;
  }
  if (attempt.phase === 'biting') {
    return (
      attempt.expiresAt === biteAt + strikeWindowSteps &&
      clock.tick >= biteAt &&
      clock.tick < attempt.expiresAt &&
      state.direction === cast.direction
    );
  }
  if (attempt.phase === 'missed') return clock.tick >= biteAt + strikeWindowSteps;
  if (encounter === 'small') return attempt.phase === 'caught' && clock.tick >= biteAt;
  if (attempt.phase !== 'fighting') {
    const minimumFightSteps =
      attempt.phase === 'caught' ? 260 : attempt.phase === 'escape' ? 154 : 115;
    return clock.tick >= cast.releasedAt + minimumBiteSteps + minimumFightSteps;
  }
  if (
    attempt.hookedAt < cast.releasedAt + minimumBiteSteps ||
    attempt.hookedAt >= cast.releasedAt + maximumBiteSteps + strikeWindowSteps ||
    attempt.hookedAt > clock.tick ||
    state.direction !== cast.direction
  ) {
    return false;
  }

  const { fight } = attempt;
  const activeSteps = clock.tick - attempt.hookedAt;
  const currentMovement = movement(randomState, fight.running);
  const movementSteps = currentMovement.remainingSteps - fight.remainingSteps;
  const earlierSteps = activeSteps - movementSteps;
  // The first phase is a rest. Later rests require at least one rest and run.
  const validMovementTiming = fight.running
    ? earlierSteps >= 90
    : earlierSteps === 0 || earlierSteps >= 150;
  // During the first rest the fish cannot pull, and tension changes by at
  // most one per step. At least the first twenty steps tire the fish.
  const validFirstRest =
    earlierSteps !== 0 ||
    (fight.distance <= 1000 &&
      fight.distance % 5 === 0 &&
      fight.tension <= Math.min(50, 40 + activeSteps) &&
      fight.stamina <= 260 - Math.min(activeSteps, 20));
  // Active fights cannot already satisfy any terminal condition.
  return (
    validFirstRest &&
    fight.direction === currentMovement.direction &&
    movementSteps >= 0 &&
    movementSteps <= activeSteps &&
    validMovementTiming &&
    fight.tension >= Math.max(0, 40 - activeSteps) &&
    fight.tension <= 40 + activeSteps * 2 &&
    fight.distance <= 1000 + activeSteps * 3 &&
    fight.distance >= Math.max(0, 1000 - activeSteps * 5) &&
    fight.stamina >= Math.max(0, 260 - activeSteps) &&
    fight.slackSteps <= activeSteps &&
    fight.slackSteps > 0 === fight.tension <= 5 &&
    !(fight.distance <= 20 && fight.stamina === 0)
  );
}

export const fishingStateSchema = z
  .strictObject({
    clock: z.strictObject({ tick, paused: z.boolean() }),
    randomState: tick.max(0xffffffff),
    encounter,
    strikeWindowSteps: id,
    direction: z.number(),
    nextCastId: id,
    attempt,
    catches: z.array(z.strictObject({ id, encounter })),
  })
  .refine(
    (state) =>
      state.catches.every(
        (caught, index) =>
          caught.id < state.nextCastId &&
          caught.encounter === state.encounter &&
          caught.id > (state.catches[index - 1]?.id ?? 0),
      ),
    'Invalid catch ledger',
  )
  .refine(hasCoherentAttempt, 'Inconsistent fishing attempt');

const checkpointSchema = z.strictObject({
  version: z.literal(1),
  state: fishingStateSchema,
});

// Separate from the version-one clock save. This is a simulation checkpoint,
// not yet the player-facing save format or automatic save system.
export function parseFishingCheckpoint(input: unknown) {
  return checkpointSchema.parse(input);
}

export function createFishingCheckpoint(state: FishingState) {
  return parseFishingCheckpoint({ version: 1, state });
}
