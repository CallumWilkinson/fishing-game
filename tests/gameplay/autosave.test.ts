import { expect, test } from 'vitest';
import { createAutosave, prepareRestoredSession } from '../../src/gameplay/autosave';
import type { FishingCommand } from '../../src/sim/fishing';
import {
  createPlayerSession,
  replayPlayerSession,
  type PlayerSession,
} from '../../src/sim/player-session';

function steps(count: number): FishingCommand[] {
  return Array.from({ length: count }, () => ({ type: 'step' }));
}

test('Given_ActiveFishing_When_UpdatingEveryStep_Then_OnlyTransitionsAndWholeSecondsAreSaved', () => {
  // Given
  const saved: [number, string, number, boolean][] = [];
  const autosave = createAutosave(
    (session) => {
      saved.push([
        session.attemptId,
        session.fishing.attempt.phase,
        session.fishing.clock.tick,
        session.fishing.clock.paused,
      ]);
      return Promise.resolve();
    },
    () => {},
  );
  let session = createPlayerSession(0);
  // When
  autosave.update(session);
  for (const command of [
    { type: 'start-cast' },
    ...steps(60),
    { type: 'release' },
    ...steps(125),
    { type: 'pause' },
  ] satisfies FishingCommand[]) {
    session = replayPlayerSession(session, [command]).session;
    autosave.update(session);
  }
  // Then
  expect(saved).toEqual([
    [0, 'idle', 0, false],
    [1, 'casting', 0, false],
    [1, 'casting', 60, false],
    [1, 'waiting', 60, false],
    [1, 'waiting', 120, false],
    [1, 'waiting', 180, false],
    [1, 'waiting', 185, true],
  ]);
});

test('Given_AWriteInFlight_When_AStateChangeStartsAnotherWrite_Then_OnlyTheLatestCompletionUpdatesStatus', async () => {
  // Given
  const statuses: string[] = [];
  const pending: (() => void)[] = [];
  const autosave = createAutosave(
    () => new Promise<void>((resolve) => pending.push(resolve)),
    (status) => statuses.push(status),
  );
  const initial = createPlayerSession(0);
  // When
  autosave.update(initial);
  autosave.update(replayPlayerSession(initial, [{ type: 'start-cast' }]).session);
  pending[0]!();
  await Promise.resolve();
  pending[1]!();
  await Promise.resolve();
  // Then
  expect(statuses).toEqual(['saving', 'saving', 'saved']);
});

test('Given_AFailedWrite_When_AnotherActiveSecondPasses_Then_TheLatestCheckpointIsRetried', async () => {
  // Given
  const states: PlayerSession[] = [];
  const statuses: string[] = [];
  const autosave = createAutosave(
    (session) => {
      states.push(session);
      return states.length === 1 ? Promise.reject(new Error('Storage failure')) : Promise.resolve();
    },
    (status) => statuses.push(status),
  );
  const initial = createPlayerSession(0);
  // When
  autosave.update(initial);
  await Promise.resolve();
  const later = replayPlayerSession(initial, steps(60)).session;
  autosave.update(later);
  await Promise.resolve();
  // Then
  expect({ statuses, states }).toEqual({
    statuses: ['saving', 'failed', 'saving', 'saved'],
    states: [initial, later],
  });
});

test('Given_AHeldFight_When_RestoringAfterReload_Then_ProgressFreezesAndHeldInputIsCleared', () => {
  // Given
  const before = replayPlayerSession(createPlayerSession(4022418577), [
    { type: 'start-cast' },
    ...steps(60),
    { type: 'release' },
    ...steps(586),
    { type: 'strike' },
    { type: 'reel', held: true },
    { type: 'steer', direction: -1 },
    ...steps(25),
  ]).session;
  const attempt = before.fishing.attempt;
  if (attempt.phase !== 'fighting') throw new Error('Expected a hooked fish');
  // When
  const restored = prepareRestoredSession(before);
  // Then
  expect(restored).toEqual({
    ...before,
    fishing: {
      ...before.fishing,
      clock: { ...before.fishing.clock, paused: true },
      attempt: { ...attempt, fight: { ...attempt.fight, reeling: false, steering: 0 } },
    },
  });
});

test('Given_AHeldCast_When_RestoringAfterReload_Then_ItIsReleasedAtTheSavedCharge', () => {
  // Given
  const before = replayPlayerSession(createPlayerSession(0), [
    { type: 'start-cast' },
    ...steps(30),
  ]).session;
  // When
  const restored = prepareRestoredSession(before);
  // Then
  expect(restored.fishing.attempt).toEqual({
    phase: 'waiting',
    cast: { id: 1, releasedAt: 30, direction: 0, distance: 0.5 },
    biteAt: 542,
  });
});
