import { z } from 'zod';
import { fishingStateSchema } from './fishing-checkpoint';
import { biteDelaySteps, castChargeSteps } from './sim/fishing';
import { drawLakeFish, lakeSpecies, type LakeFish } from './sim/lake-species';
import { createPlayerSession, type PlayerSession } from './sim/player-session';
import { nextRandom } from './sim/random';

const fishFields = {
  speciesId: z.enum(lakeSpecies.map((species) => species.id)),
  name: z.enum(lakeSpecies.map((species) => species.name)),
  encounter: z.enum(['small', 'large-common']),
  lengthMm: z.int().positive(),
  weightGrams: z.int().positive(),
};

function matchesSpecies(fish: LakeFish): boolean {
  return lakeSpecies.some(
    (species) =>
      species.id === fish.speciesId &&
      species.name === fish.name &&
      species.encounter === fish.encounter &&
      fish.lengthMm >= species.length[0] &&
      fish.lengthMm <= species.length[1] &&
      fish.weightGrams >= species.mass[0] &&
      fish.weightGrams <= species.mass[1],
  );
}

const fishSchema = z.strictObject(fishFields).refine(matchesSpecies, 'Invalid fish');
const journalEntry = z
  .strictObject({ id: z.int().positive(), ...fishFields })
  .refine(matchesSpecies, 'Invalid journal fish');

function sameFish(first: LakeFish, second: LakeFish): boolean {
  return (
    first.speciesId === second.speciesId &&
    first.name === second.name &&
    first.encounter === second.encounter &&
    first.lengthMm === second.lengthMm &&
    first.weightGrams === second.weightGrams
  );
}

// Reverse the two draws made by drawLakeFish. The multiplier is the
// modular inverse of 1664525 modulo 2^32 in version one's generator.
function previousDraw(state: number): number {
  return Math.imul(state - 1013904223, 4276115653) >>> 0;
}

// Rewind whole two-draw attempts using repeated squaring of the affine
// transformation. A sparse journal must not require replaying billions of
// missed casts or multiplying a potentially unsafe attempt identity by two.
function rewindAttempts(state: number, count: number): number {
  let multiplier = Math.imul(4276115653, 4276115653);
  let offset = previousDraw(previousDraw(0));
  while (count > 0) {
    if (count % 2 === 1) state = (Math.imul(multiplier, state) + offset) >>> 0;
    offset = (Math.imul(multiplier, offset) + offset) >>> 0;
    multiplier = Math.imul(multiplier, multiplier);
    count = Math.floor(count / 2);
  }
  return state;
}

// Version-one player saves use the production aim slider's integer range.
function isPlayerAim(direction: number): boolean {
  return Number.isInteger(direction) && direction >= -20 && direction <= 20;
}

function hasCoherentSession(session: PlayerSession): boolean {
  const { fishing, attemptId, fish, journal } = session;
  const phase = fishing.attempt.phase;
  if (!isPlayerAim(fishing.direction)) return false;
  if (
    !journal.every(
      (entry, index) => entry.id <= attemptId && entry.id > (journal[index - 1]?.id ?? 0),
    )
  )
    return false;

  // The simulation starts afresh for each outer attempt; earlier catches
  // live only in the session's ordered journal.
  if (phase === 'idle')
    return (
      attemptId === 0 &&
      fish === null &&
      journal.length === 0 &&
      fishing.catches.length === 0 &&
      fishing.encounter === 'small' &&
      session.speciesRandomState === createPlayerSession(fishing.randomState).speciesRandomState
    );

  if (
    attemptId === 0 ||
    attemptId >= Number.MAX_SAFE_INTEGER ||
    !fish ||
    fishing.encounter !== fish.encounter
  )
    return false;
  const fishAt = (id: number) =>
    drawLakeFish(rewindAttempts(session.speciesRandomState, attemptId - id + 1)).fish;
  if (
    !sameFish(fish, fishAt(attemptId)) ||
    !journal.every((entry) => sameFish(entry, fishAt(entry.id)))
  )
    return false;
  if (fishing.attempt.phase === 'casting') {
    if (fishing.attempt.startedAt !== 0) return false;
  } else if (
    !isPlayerAim(fishing.attempt.cast.direction) ||
    fishing.attempt.cast.distance !== Math.min(fishing.attempt.cast.releasedAt / castChargeSteps, 1)
  )
    return false;
  // The initial core seed is also known for the first attempt. Later fights
  // may have consumed a variable number of core draws.
  if (attemptId === 1) {
    const seed =
      (rewindAttempts(session.speciesRandomState, 1) ^
        createPlayerSession(0).speciesRandomState) >>>
      0;
    if (phase === 'casting' && fishing.randomState !== seed) return false;
    if (fishing.attempt.phase === 'fighting') {
      const biteAt = fishing.attempt.cast.releasedAt + biteDelaySteps(nextRandom(seed));
      if (
        fishing.attempt.hookedAt < biteAt ||
        fishing.attempt.hookedAt >= biteAt + fishing.strikeWindowSteps
      )
        return false;
    }
    if (
      (phase === 'waiting' ||
        phase === 'biting' ||
        phase === 'missed' ||
        (phase === 'caught' && fish.encounter === 'small')) &&
      fishing.randomState !== nextRandom(seed)
    )
      return false;
  }
  const expectedNextCastId = phase === 'casting' ? 1 : 2;
  const caught = phase === 'caught';
  if (fishing.nextCastId !== expectedNextCastId || fishing.catches.length !== (caught ? 1 : 0))
    return false;

  const current = journal.at(-1);
  if (!caught) return current?.id !== attemptId;
  return current?.id === attemptId && sameFish(current, fish);
}

const playerCheckpoint = z.strictObject({
  version: z.literal(1),
  session: z
    .strictObject({
      fishing: fishingStateSchema,
      speciesRandomState: z.int().nonnegative().max(0xffffffff),
      attemptId: z.int().nonnegative(),
      fish: fishSchema.nullable(),
      journal: z.array(journalEntry),
    })
    .refine(hasCoherentSession, 'Inconsistent player session'),
});

export function parsePlayerCheckpoint(input: unknown) {
  return playerCheckpoint.parse(input);
}

export function createPlayerCheckpoint(session: PlayerSession) {
  return parsePlayerCheckpoint({ version: 1, session });
}

// Recovery may advance an existing session, but must never replace its seed
// lineage or discard or alter a catch already recorded by the authoritative slot.
export function containsPlayerHistory(later: PlayerSession, earlier: PlayerSession): boolean {
  return (
    later.attemptId >= earlier.attemptId &&
    rewindAttempts(later.speciesRandomState, later.attemptId - earlier.attemptId) ===
      earlier.speciesRandomState &&
    earlier.journal.every((entry, index) => {
      const candidate = later.journal[index];
      return candidate !== undefined && candidate.id === entry.id && sameFish(candidate, entry);
    })
  );
}
