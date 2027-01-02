import { expect, test } from 'vitest';
import {
  choosePendingCatch,
  clearPendingCatch,
  readPendingCatches,
  writePendingCatch,
} from '../../src/gameplay/pending-catch';
import { createPlayerCheckpoint } from '../../src/player-checkpoint';
import type { FishingCommand } from '../../src/sim/fishing';
import { createPlayerSession, replayPlayerSession } from '../../src/sim/player-session';

function storage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

function steps(count: number): FishingCommand[] {
  return Array.from({ length: count }, () => ({ type: 'step' }));
}

const writer = '7dfbfc66-2d54-47d5-9ffc-ff47b9602b41';
const other = 'e6d7531d-54e9-4f50-9ee2-c3ee76c94070';
const cast: FishingCommand[] = [{ type: 'start-cast' }, ...steps(60), { type: 'release' }];
const bite = replayPlayerSession(createPlayerSession(0), [...cast, ...steps(512)]).session;
const caught = replayPlayerSession(bite, [{ type: 'strike' }]).session;
const current = createPlayerCheckpoint(bite);
const target = createPlayerCheckpoint(caught);

test('Given_APendingCatchOnTheExactLegacySlotVersion_When_Recovering_Then_TheCatchIsSelected', () => {
  // Given
  const base = { revision: 4, writer: null };
  const marker = writePendingCatch(storage(), writer, base, target);
  // When
  const result = choosePendingCatch([marker], base, current);
  // Then
  expect(result).toEqual({ selected: marker, recorded: [], warning: false });
});

test('Given_AQueuedEarlierWriteFromTheSameWriter_When_Recovering_Then_ThePendingCatchIsSelected', () => {
  // Given
  const marker = writePendingCatch(storage(), writer, { revision: 4, writer: other }, target);
  // When
  const result = choosePendingCatch([marker], { revision: 5, writer }, current);
  // Then
  expect(result).toEqual({ selected: marker, recorded: [], warning: false });
});

test('Given_AnotherWriterAdvancedTheSlot_When_Recovering_Then_ThePendingCatchCannotOverwriteIt', () => {
  // Given
  const marker = writePendingCatch(storage(), writer, { revision: 4, writer }, target);
  // When
  const result = choosePendingCatch([marker], { revision: 5, writer: other }, current);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_ThePendingCatchIsAlreadyRecorded_When_Recovering_Then_OnlyTheMarkerIsCleared', () => {
  // Given
  const marker = writePendingCatch(storage(), writer, { revision: 4, writer }, target);
  // When
  const result = choosePendingCatch([marker], { revision: 6, writer: other }, target);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [marker], warning: false });
});

test('Given_AnUnrelatedSeedOnTheExactBaseRevision_When_Recovering_Then_NoHistoryIsOverwritten', () => {
  // Given
  const base = { revision: 4, writer };
  const marker = writePendingCatch(storage(), writer, base, target);
  const unrelated = createPlayerCheckpoint(createPlayerSession(1));
  // When
  const result = choosePendingCatch([marker], base, unrelated);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_TwoCompetingPendingWritersOnOneBase_When_Recovering_Then_NeitherIsChosen', () => {
  // Given
  const base = { revision: 4, writer: null };
  const first = writePendingCatch(storage(), writer, base, target);
  const second = writePendingCatch(storage(), other, base, target);
  // When
  const result = choosePendingCatch([first, second], base, current);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_TheSameAttemptAlreadyMissedItsBite_When_Recovering_Then_ItCannotBecomeACatch', () => {
  // Given
  const base = { revision: 4, writer };
  const marker = writePendingCatch(storage(), writer, base, target);
  const missed = createPlayerCheckpoint(replayPlayerSession(bite, steps(120)).session);
  // When
  const result = choosePendingCatch([marker], base, missed);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_TheFirstCatchWasPendingBeforeTheFirstSlotCommit_When_Recovering_Then_ItCanInitializeTheEmptySlot', () => {
  // Given
  const base = { revision: 0, writer: null };
  const marker = writePendingCatch(storage(), writer, base, target);
  // When
  const result = choosePendingCatch([marker], base, undefined);
  // Then
  expect(result).toEqual({ selected: marker, recorded: [], warning: false });
});

test('Given_AValidIntentAndMalformedIntent_When_Reading_Then_OnlyTheValidIntentIsReturnedWithAWarning', () => {
  // Given
  const local = storage();
  const marker = writePendingCatch(local, writer, { revision: 4, writer }, target);
  local.setItem('greenwood-pending-catch:' + other, '{"version":999}');
  // When
  const result = readPendingCatches(local);
  // Then
  expect(result).toEqual({ records: [marker], warning: true });
});

test('Given_AnEarlierCompletionWithANewerPendingCatch_When_Clearing_Then_TheNewerMarkerSurvives', () => {
  // Given
  const local = storage();
  const first = writePendingCatch(local, writer, { revision: 4, writer }, target);
  const next = createPlayerCheckpoint(
    replayPlayerSession(caught, [...cast, ...steps(550), { type: 'strike' }]).session,
  );
  const second = writePendingCatch(local, writer, { revision: 5, writer }, next);
  // When
  clearPendingCatch(local, first);
  // Then
  expect(readPendingCatches(local)).toEqual({ records: [second], warning: false });
});

test('Given_ACommittedPendingCatch_When_ClearingItsExactMarker_Then_NoIntentRemains', () => {
  // Given
  const local = storage();
  const marker = writePendingCatch(local, writer, { revision: 4, writer }, target);
  // When
  clearPendingCatch(local, marker);
  // Then
  expect(readPendingCatches(local)).toEqual({ records: [], warning: false });
});

test('Given_AnEarlierAttemptWasAlreadyMissed_When_AnIntentAddsThatCatchToHistory_Then_ItIsRejected', () => {
  // Given
  const base = { revision: 11, writer };
  const laterWaiting = createPlayerCheckpoint(
    replayPlayerSession(createPlayerSession(0), [...cast, ...steps(632), ...cast]).session,
  );
  const inventedEarlierCatch = createPlayerCheckpoint(
    replayPlayerSession(caught, [...cast, ...steps(550), { type: 'strike' }]).session,
  );
  const marker = writePendingCatch(storage(), writer, base, inventedEarlierCatch);
  // When
  const result = choosePendingCatch([marker], base, laterWaiting);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_TheSameAttemptHasAdvancedPastThePendingCatchTick_When_Recovering_Then_TheOlderStateIsRejected', () => {
  // Given
  const base = { revision: 8, writer };
  const laterBite = createPlayerCheckpoint(replayPlayerSession(bite, steps(119)).session);
  const marker = writePendingCatch(storage(), writer, base, target);
  // When
  const result = choosePendingCatch([marker], base, laterBite);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_TheSameAttemptHasAReleasedCast_When_AnIntentChangesItsDirection_Then_ItIsRejected', () => {
  // Given
  const base = { revision: 8, writer };
  const differentCast = createPlayerCheckpoint(
    replayPlayerSession(createPlayerSession(0), [{ type: 'aim', direction: 20 }, ...cast]).session,
  );
  const marker = writePendingCatch(storage(), writer, base, target);
  // When
  const result = choosePendingCatch([marker], base, differentCast);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_AChargeAlreadyReachedTick50_When_AnIntentClaimsItWasReleasedAtTick30_Then_ItIsRejected', () => {
  // Given
  const base = { revision: 8, writer };
  const charging = createPlayerCheckpoint(
    replayPlayerSession(createPlayerSession(0), [{ type: 'start-cast' }, ...steps(50)]).session,
  );
  const earlyRelease = createPlayerCheckpoint(
    replayPlayerSession(createPlayerSession(0), [
      { type: 'start-cast' },
      ...steps(30),
      { type: 'release' },
      ...steps(512),
      { type: 'strike' },
    ]).session,
  );
  const marker = writePendingCatch(storage(), writer, base, earlyRelease);
  // When
  const result = choosePendingCatch([marker], base, charging);
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_ASecondSmallFishIsWaiting_When_AnIntentChangesItsCoreRandomState_Then_ItIsRejected', () => {
  // Given
  const base = { revision: 8, writer };
  const laterWaiting = replayPlayerSession(createPlayerSession(0), [
    ...cast,
    ...steps(632),
    ...cast,
  ]).session;
  const laterCaught = replayPlayerSession(laterWaiting, [
    ...steps(550),
    { type: 'strike' },
  ]).session;
  const altered = createPlayerCheckpoint({
    ...laterCaught,
    fishing: { ...laterCaught.fishing, randomState: 0 },
  });
  const marker = writePendingCatch(storage(), writer, base, altered);
  // When
  const result = choosePendingCatch([marker], base, createPlayerCheckpoint(laterWaiting));
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});

test('Given_AChargeIsSavedBeforeRelease_When_ItsSmallCatchIsRecovered_Then_TheIntentIsSelected', () => {
  // Given
  const base = { revision: 8, writer };
  const charging = createPlayerCheckpoint(
    replayPlayerSession(createPlayerSession(0), [{ type: 'start-cast' }, ...steps(50)]).session,
  );
  const marker = writePendingCatch(storage(), writer, base, target);
  // When
  const result = choosePendingCatch([marker], base, charging);
  // Then
  expect(result).toEqual({ selected: marker, recorded: [], warning: false });
});

test('Given_ALateValidStrikeThenPause_When_ARecoveryIntentContainsALaterTerminalTick_Then_ItIsSelected', () => {
  // Given
  const base = { revision: 8, writer };
  const lateBite = replayPlayerSession(bite, steps(119)).session;
  const terminal = createPlayerCheckpoint(
    replayPlayerSession(lateBite, [{ type: 'strike' }, { type: 'step' }, { type: 'pause' }])
      .session,
  );
  const marker = writePendingCatch(storage(), writer, base, terminal);
  // When
  const result = choosePendingCatch([marker], base, createPlayerCheckpoint(lateBite));
  // Then
  expect(result).toEqual({ selected: marker, recorded: [], warning: false });
});

test('Given_ALargeFishWasJustHooked_When_AnIntentClaimsItLandedWithoutAFight_Then_ItIsRejected', () => {
  // Given
  const base = { revision: 8, writer };
  const seed = 4022418577;
  const hooked = replayPlayerSession(createPlayerSession(seed), [
    ...cast,
    ...steps(586),
    { type: 'strike' },
  ]).session;
  const attempt = hooked.fishing.attempt;
  if (attempt.phase !== 'fighting' || !hooked.fish) throw new Error('Expected hooked large fish.');
  const forged = createPlayerCheckpoint({
    ...hooked,
    fishing: {
      ...hooked.fishing,
      attempt: { phase: 'caught', cast: attempt.cast },
      catches: [{ id: 1, encounter: 'large-common' }],
    },
    journal: [{ id: 1, ...hooked.fish }],
  });
  const marker = writePendingCatch(storage(), writer, base, forged);
  // When
  const result = choosePendingCatch([marker], base, createPlayerCheckpoint(hooked));
  // Then
  expect(result).toEqual({ selected: undefined, recorded: [], warning: true });
});
