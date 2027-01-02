import { expect, test } from 'vitest';
import { createPlayerCheckpoint, parsePlayerCheckpoint } from '../../src/player-checkpoint';
import type { FishingCommand } from '../../src/sim/fishing';
import { createPlayerSession, replayPlayerSession } from '../../src/sim/player-session';

function steps(count: number): FishingCommand[] {
  return Array.from({ length: count }, () => ({ type: 'step' }));
}

const firstCast: FishingCommand[] = [{ type: 'start-cast' }, ...steps(60), { type: 'release' }];

test.each([
  ['idle', 0, []],
  ['casting', 0, [{ type: 'start-cast' }, ...steps(20)]],
  ['waiting', 0, firstCast],
  ['biting', 0, [...firstCast, ...steps(631)]],
  ['caught', 0, [...firstCast, ...steps(512), { type: 'strike' }]],
  ['missed', 0, [...firstCast, ...steps(632)]],
  ['fighting', 4022418577, [...firstCast, ...steps(586), { type: 'strike' }, ...steps(25)]],
  ['escape', 4022418577, [...firstCast, ...steps(586), { type: 'strike' }, ...steps(2000)]],
] satisfies [string, number, FishingCommand[]][])(
  'Given_APlayerSessionInPhase_%s_When_RoundTrippingTheSave_Then_TheExactSessionSurvives',
  (phase, seed, commands) => {
    // Given
    const original = replayPlayerSession(createPlayerSession(seed), [
      ...commands,
      { type: 'pause' },
    ]).session;
    // When
    const restored = parsePlayerCheckpoint(
      JSON.parse(JSON.stringify(createPlayerCheckpoint(original))),
    );
    // Then
    expect({ phase: restored.session.fishing.attempt.phase, restored }).toEqual({
      phase,
      restored: { version: 1, session: original },
    });
  },
);

test('Given_ASavedNearExpiryBite_When_ReopeningAndStrikingTwice_Then_OnlyOneCatchIsAwarded', () => {
  // Given
  const before = replayPlayerSession(createPlayerSession(0), [
    ...firstCast,
    ...steps(631),
    { type: 'pause' },
  ]).session;
  // When
  const reopened = parsePlayerCheckpoint(createPlayerCheckpoint(before)).session;
  const result = replayPlayerSession(reopened, [
    ...steps(1000),
    { type: 'resume' },
    { type: 'strike' },
    { type: 'strike' },
  ]).session;
  // Then
  expect(result.journal).toEqual([
    {
      id: 1,
      speciesId: 'roach',
      name: 'Roach',
      encounter: 'small',
      lengthMm: 284,
      weightGrams: 463,
    },
  ]);
});

test('Given_TwoCatches_When_Reopening_Then_TheJournalAndRandomStateArePreserved', () => {
  // Given
  const before = replayPlayerSession(createPlayerSession(0), [
    ...firstCast,
    ...steps(512),
    { type: 'strike' },
    ...firstCast,
    ...steps(550),
    { type: 'strike' },
  ]).session;
  // When
  const restored = parsePlayerCheckpoint(createPlayerCheckpoint(before)).session;
  // Then
  expect(restored).toEqual(before);
});

const landed = replayPlayerSession(createPlayerSession(0), [
  ...firstCast,
  ...steps(512),
  { type: 'strike' },
]).session;
const entry = landed.journal[0]!;
const invalidSessions: [string, unknown][] = [
  ['negative identity', { ...landed, attemptId: -1 }],
  ['zero active identity', { ...landed, attemptId: 0 }],
  [
    'exhausted identity',
    {
      ...landed,
      attemptId: Number.MAX_SAFE_INTEGER,
      journal: [{ ...entry, id: Number.MAX_SAFE_INTEGER }],
    },
  ],
  ['invalid RNG', { ...landed, speciesRandomState: 0x100000000 }],
  ['inconsistent first core RNG', { ...landed, fishing: { ...landed.fishing, randomState: 0 } }],
  ['different RNG', { ...landed, speciesRandomState: 0 }],
  ['missing fish', { ...landed, fish: null }],
  [
    'wrong draw',
    { ...landed, fish: { ...landed.fish, lengthMm: 285 }, journal: [{ ...entry, lengthMm: 285 }] },
  ],
  ['missing catch', { ...landed, journal: [] }],
  ['duplicate catch', { ...landed, journal: [entry, entry] }],
  ['future catch', { ...landed, journal: [{ ...entry, id: 2 }] }],
  ['different measurements', { ...landed, journal: [{ ...entry, weightGrams: 464 }] }],
  ['invalid species name', { ...landed, fish: { ...landed.fish, name: 'Perch' } }],
  ['invalid species length', { ...landed, fish: { ...landed.fish, lengthMm: 999 } }],
  ['invalid historical weight', { ...landed, journal: [{ ...entry, weightGrams: 999 }] }],
  ['unexpected core ledger', { ...landed, fishing: { ...landed.fishing, nextCastId: 3 } }],
  ['idle fish', { ...createPlayerSession(0), fish: landed.fish }],
  [
    'unearned reward',
    { ...landed, fishing: replayPlayerSession(createPlayerSession(0), firstCast).session.fishing },
  ],
];

test.each(invalidSessions)(
  'Given_AnInconsistentSession_%s_When_Parsing_Then_TheSaveIsRejected',
  (_, session) => {
    // Given
    const checkpoint = { version: 1, session };
    // When
    const parse = () => parsePlayerCheckpoint(checkpoint);
    // Then
    expect(parse).toThrow();
  },
);

test('Given_AFutureVersion_When_Parsing_Then_TheSaveIsRejected', () => {
  // Given
  const checkpoint = { version: 2, session: landed };
  // When
  const parse = () => parsePlayerCheckpoint(checkpoint);
  // Then
  expect(parse).toThrow();
});

test('Given_TwoValidCatches_When_AlteringOnlyAnOlderMeasurement_Then_TheSaveIsRejected', () => {
  // Given
  const session = replayPlayerSession(createPlayerSession(0), [
    ...firstCast,
    ...steps(512),
    { type: 'strike' },
    ...firstCast,
    ...steps(550),
    { type: 'strike' },
  ]).session;
  const invalid = {
    version: 1,
    session: {
      ...session,
      journal: [{ ...session.journal[0]!, lengthMm: 285 }, session.journal[1]!],
    },
  };
  // When
  const parse = () => parsePlayerCheckpoint(invalid);
  // Then
  expect(parse).toThrow();
});

test('Given_AnIdleSession_When_TheSpeciesRngDiffersFromItsInitialSeed_Then_TheSaveIsRejected', () => {
  // Given
  const invalid = { version: 1, session: { ...createPlayerSession(0), speciesRandomState: 1 } };
  // When
  const parse = () => parsePlayerCheckpoint(invalid);
  // Then
  expect(parse).toThrow();
});

test('Given_AChargingSession_When_ItsAttemptStartsAfterTheResetClock_Then_TheSaveIsRejected', () => {
  // Given
  const session = replayPlayerSession(createPlayerSession(0), [
    { type: 'start-cast' },
    ...steps(20),
  ]).session;
  const invalid = {
    version: 1,
    session: {
      ...session,
      fishing: { ...session.fishing, attempt: { phase: 'casting', startedAt: 5 } },
    },
  };
  // When
  const parse = () => parsePlayerCheckpoint(invalid);
  // Then
  expect(parse).toThrow();
});

test('Given_AReleasedCast_When_TheChargeDisagreesWithTheAttemptClock_Then_TheSaveIsRejected', () => {
  // Given
  const session = replayPlayerSession(createPlayerSession(0), firstCast).session;
  const attempt = session.fishing.attempt;
  if (attempt.phase !== 'waiting') throw new Error('Expected a waiting cast');
  const invalid = {
    version: 1,
    session: {
      ...session,
      fishing: {
        ...session.fishing,
        attempt: { ...attempt, cast: { ...attempt.cast, distance: 0.5 } },
      },
    },
  };
  // When
  const parse = () => parsePlayerCheckpoint(invalid);
  // Then
  expect(parse).toThrow();
});

test('Given_AJournalWithAnEnormousGapAcrossAnRngCycle_When_Parsing_Then_TheExactSparseRecordSurvives', () => {
  // Given
  const original = replayPlayerSession(createPlayerSession(0), [
    ...firstCast,
    ...steps(512),
    { type: 'strike' },
    ...firstCast,
    ...steps(550),
    { type: 'strike' },
  ]).session;
  const laterId = 2 ** 40 + 2;
  const session = {
    ...original,
    attemptId: laterId,
    journal: [original.journal[0]!, { ...original.journal[1]!, id: laterId }],
  };
  // When
  const restored = parsePlayerCheckpoint({ version: 1, session });
  // Then
  expect(restored.session).toEqual(session);
});

test('Given_AFirstAttemptFight_When_TheHookPredatesItsDeterministicBite_Then_TheSaveIsRejected', () => {
  // Given
  const session = replayPlayerSession(createPlayerSession(4022418577), [
    ...firstCast,
    ...steps(586),
    { type: 'strike' },
    ...steps(25),
  ]).session;
  const attempt = session.fishing.attempt;
  if (attempt.phase !== 'fighting') throw new Error('Expected a hooked fish');
  const invalid = {
    version: 1,
    session: {
      ...session,
      fishing: {
        ...session.fishing,
        clock: { tick: 385, paused: false },
        attempt: { ...attempt, hookedAt: 360 },
      },
    },
  };
  // When
  const parse = () => parsePlayerCheckpoint(invalid);
  // Then
  expect(parse).toThrow();
});

test.each([-21, 21, 0.5])(
  'Given_AnInvalidPlayerAim_%s_When_ParsingAnIdleSave_Then_TheSaveIsRejected',
  (direction) => {
    // Given
    const session = replayPlayerSession(createPlayerSession(0), [
      { type: 'aim', direction },
    ]).session;
    // When
    const parse = () => parsePlayerCheckpoint({ version: 1, session });
    // Then
    expect(parse).toThrow();
  },
);

test.each([-21, 21, 0.5])(
  'Given_AnInvalidPreviousCastAim_%s_When_ParsingATerminalSave_Then_TheSaveIsRejected',
  (direction) => {
    // Given
    const session = replayPlayerSession(createPlayerSession(0), [
      { type: 'aim', direction },
      ...firstCast,
      ...steps(512),
      { type: 'strike' },
      { type: 'aim', direction: 0 },
    ]).session;
    // When
    const parse = () => parsePlayerCheckpoint({ version: 1, session });
    // Then
    expect(parse).toThrow();
  },
);

test.each([-20, 20])(
  'Given_APreviousCastAtAimLimit_%s_When_PlayerAimsElsewhereAfterCatch_Then_TheSaveRoundTrips',
  (direction) => {
    // Given
    const session = replayPlayerSession(createPlayerSession(0), [
      { type: 'aim', direction },
      ...firstCast,
      ...steps(512),
      { type: 'strike' },
      { type: 'aim', direction: -direction },
    ]).session;
    // When
    const restored = parsePlayerCheckpoint({ version: 1, session });
    // Then
    expect(restored.session).toEqual(session);
  },
);
