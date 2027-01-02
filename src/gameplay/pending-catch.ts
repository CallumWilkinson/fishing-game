import { z } from 'zod';
import { containsPlayerHistory, parsePlayerCheckpoint } from '../player-checkpoint';
import { biteDelaySteps } from '../sim/fishing';
import { startFight, type Fight } from '../sim/fight';
import { nextRandom } from '../sim/random';

type Checkpoint = ReturnType<typeof parsePlayerCheckpoint>;
type SlotVersion = { revision: number; writer: string | null };
type PendingIntent = {
  version: 1;
  writer: string;
  base: SlotVersion;
  checkpoint: Checkpoint;
};
type PendingRecord = { key: string; raw: string; intent: PendingIntent };

const prefix = 'greenwood-pending-catch:';
const envelope = z.strictObject({
  version: z.literal(1),
  writer: z.uuid(),
  base: z.strictObject({ revision: z.int().nonnegative(), writer: z.uuid().nullable() }),
  checkpoint: z.unknown(),
});

function parseIntent(raw: string): PendingIntent {
  const value = envelope.parse(JSON.parse(raw));
  const checkpoint = parsePlayerCheckpoint(value.checkpoint);
  if (checkpoint.session.fishing.attempt.phase !== 'caught')
    throw new Error('Pending recovery must contain a landed catch.');
  return { ...value, checkpoint };
}

export function readPendingCatches(storage: Storage | undefined) {
  const records: PendingRecord[] = [];
  let warning = false;
  if (!storage) return { records, warning: true };
  try {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const raw = storage.getItem(key);
      if (raw === null) continue;
      try {
        const intent = parseIntent(raw);
        if (key !== prefix + intent.writer) throw new Error('Pending writer does not match key.');
        records.push({ key, raw, intent });
      } catch {
        warning = true;
      }
    }
  } catch {
    return { records: [], warning: true };
  }
  return { records, warning };
}

export function writePendingCatch(
  storage: Storage | undefined,
  writer: string,
  base: SlotVersion,
  checkpoint: Checkpoint,
): PendingRecord {
  if (!storage) throw new Error('Immediate catch recovery is unavailable.');
  const intent: PendingIntent = { version: 1, writer, base, checkpoint };
  const key = prefix + writer;
  const raw = JSON.stringify(intent);
  storage.setItem(key, raw);
  return { key, raw, intent };
}

// An earlier transaction may finish after a newer catch has replaced the
// marker. Only remove the exact serialized intent whose catch is durable.
export function clearPendingCatch(storage: Storage | undefined, record: PendingRecord) {
  try {
    if (storage?.getItem(record.key) === record.raw) storage.removeItem(record.key);
  } catch {
    // The authoritative transaction has already committed. A retained marker
    // is harmless: recovery checks that its catch is already recorded.
  }
}

export function alreadyRecorded(checkpoint: Checkpoint, record: PendingRecord): boolean {
  return containsPlayerHistory(checkpoint.session, record.intent.checkpoint.session);
}

// Version-one fights can reduce stamina by at most one and distance by
// at most five units per active step; landing requires stamina zero and
// distance at most twenty. This is a lower bound, not a replay of inputs.
function minimumLandingSteps(fight: Fight): number {
  return Math.max(1, fight.stamina, Math.ceil((fight.distance - 20) / 5));
}

// A same-attempt recovery must continue the saved cast rather than replace
// its timing, direction or directly verifiable random draws.
function continuesAttempt(later: Checkpoint, earlier: Checkpoint): boolean {
  const target = later.session.fishing;
  const current = earlier.session.fishing;
  if (target.strikeWindowSteps !== current.strikeWindowSteps) return false;
  if (later.session.attemptId !== earlier.session.attemptId) return true;
  if (target.attempt.phase !== 'caught' || target.clock.tick < current.clock.tick) return false;
  if (current.attempt.phase === 'idle') return false;

  const cast = target.attempt.cast;
  const charging = current.attempt.phase === 'casting';
  if (current.attempt.phase === 'casting') {
    if (cast.releasedAt < current.clock.tick) return false;
  } else {
    const saved = current.attempt.cast;
    if (
      cast.id !== saved.id ||
      cast.direction !== saved.direction ||
      cast.distance !== saved.distance ||
      cast.releasedAt !== saved.releasedAt
    )
      return false;
  }

  if (current.attempt.phase === 'fighting') {
    return target.clock.tick - current.clock.tick >= minimumLandingSteps(current.attempt.fight);
  }
  const releasedRandom = charging ? nextRandom(current.randomState) : current.randomState;
  const biteAt = cast.releasedAt + biteDelaySteps(releasedRandom);
  if (target.encounter === 'small') {
    // A terminal checkpoint may be saved after the landing tick, so the
    // strike window does not bound the checkpoint clock from above.
    return target.randomState === releasedRandom && target.clock.tick >= biteAt;
  }
  const earliestHook = Math.max(biteAt, current.clock.tick);
  return target.clock.tick - earliestHook >= minimumLandingSteps(startFight(releasedRandom).fight);
}

export function choosePendingCatch(
  records: readonly PendingRecord[],
  version: SlotVersion,
  current: Checkpoint | undefined,
) {
  const recorded: PendingRecord[] = [];
  const eligible: PendingRecord[] = [];
  let warning = false;
  for (const record of records) {
    if (current && alreadyRecorded(current, record)) {
      recorded.push(record);
      continue;
    }
    const { base, writer, checkpoint } = record.intent;
    const unchangedBase = base.revision === version.revision && base.writer === version.writer;
    const sameWriter = writer === version.writer && base.revision <= version.revision;
    const currentAttempt = current?.session.fishing.attempt;
    const finalLoss =
      currentAttempt?.phase === 'missed' ||
      currentAttempt?.phase === 'line-break' ||
      currentAttempt?.phase === 'escape';
    const firstNew = current && checkpoint.session.journal[current.session.journal.length];
    const extendsHistory = current
      ? containsPlayerHistory(checkpoint.session, current.session) &&
        firstNew !== undefined &&
        firstNew.id >= current.session.attemptId &&
        !(finalLoss && firstNew.id === current.session.attemptId) &&
        continuesAttempt(checkpoint, current)
      : version.revision === 0;
    if ((unchangedBase || sameWriter) && extendsHistory) eligible.push(record);
    else warning = true;
  }
  // Never guess between competing writers that each have a pending catch.
  if (eligible.length > 1) warning = true;
  return { selected: eligible.length === 1 ? eligible[0] : undefined, recorded, warning };
}
