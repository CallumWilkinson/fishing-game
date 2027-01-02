import { expect, test } from 'vitest';
import type { FishingCommand } from '../../src/sim/fishing';
import { createPlayerSession, replayPlayerSession } from '../../src/sim/player-session';

function steps(count: number): FishingCommand[] {
  return Array.from({ length: count }, () => ({ type: 'step' as const }));
}

function castAndStrike(delay: number): FishingCommand[] {
  return [
    { type: 'start-cast' },
    ...steps(60),
    { type: 'release' },
    ...steps(delay),
    { type: 'strike' },
  ];
}

test('Given_TwoSmallFishCasts_When_BothAreLanded_Then_TheJournalAndEventsUseDistinctAttemptIds', () => {
  // Given
  const initial = createPlayerSession(0);
  // When
  const { session, events } = replayPlayerSession(initial, [
    { type: 'aim', direction: 35 },
    ...castAndStrike(512),
    ...castAndStrike(550),
  ]);
  // Then
  expect({
    journal: session.journal,
    catches: events.filter((event) => event.type === 'catch').map((event) => event.attemptId),
    direction: session.fishing.direction,
    attemptId: session.attemptId,
  }).toEqual({
    journal: [
      {
        id: 1,
        speciesId: 'roach',
        name: 'Roach',
        encounter: 'small',
        lengthMm: 284,
        weightGrams: 463,
      },
      {
        id: 2,
        speciesId: 'roach',
        name: 'Roach',
        encounter: 'small',
        lengthMm: 188,
        weightGrams: 238,
      },
    ],
    catches: [1, 2],
    direction: 35,
    attemptId: 2,
  });
});

test.each([
  [2078373468, 1127, 'common-carp', 844, 7914],
  [4022418577, 586, 'brown-trout', 571, 2762],
])(
  'Given_LargeFishSeed_%s_When_Striking_Then_AFightStartsWithoutAnAward',
  (seed, delay, speciesId, lengthMm, weightGrams) => {
    // Given
    const initial = createPlayerSession(seed);
    // When
    const { session, events } = replayPlayerSession(initial, castAndStrike(delay));
    // Then
    expect({
      phase: session.fishing.attempt.phase,
      encounter: session.fishing.encounter,
      fish: {
        speciesId: session.fish?.speciesId,
        lengthMm: session.fish?.lengthMm,
        weightGrams: session.fish?.weightGrams,
      },
      journal: session.journal,
      events: events.map((event) => event.type),
    }).toEqual({
      phase: 'fighting',
      encounter: 'large-common',
      fish: { speciesId, lengthMm, weightGrams },
      journal: [],
      events: ['cast', 'bite', 'hooked'],
    });
  },
);

test('Given_AnActiveCast_When_RepeatedStartCommandsArrive_Then_TheSameFishAndAttemptArePreserved', () => {
  // Given
  const initial = createPlayerSession(0);
  const charging = replayPlayerSession(initial, [{ type: 'start-cast' }, ...steps(20)]).session;
  // When
  const { session } = replayPlayerSession(charging, [
    { type: 'start-cast' },
    ...steps(40),
    { type: 'release' },
    { type: 'start-cast' },
    ...steps(512),
    { type: 'start-cast' },
  ]);
  // Then
  expect({
    attemptId: session.attemptId,
    fish: session.fish,
    random: session.speciesRandomState,
    phase: session.fishing.attempt.phase,
  }).toEqual({
    attemptId: 1,
    fish: {
      speciesId: 'roach',
      name: 'Roach',
      encounter: 'small',
      lengthMm: 284,
      weightGrams: 463,
    },
    random: 3911581779,
    phase: 'biting',
  });
});

test('Given_APausedIdleSession_When_TryingToCast_Then_NoFishOrIdentityIsAllocated', () => {
  // Given
  const paused = replayPlayerSession(createPlayerSession(0), [{ type: 'pause' }]).session;
  // When
  const { session, events } = replayPlayerSession(paused, [{ type: 'start-cast' }, ...steps(100)]);
  // Then
  expect({ session, events }).toEqual({ session: paused, events: [] });
});

test('Given_AnInterruptedBite_When_ResumingAndStrikingTwice_Then_TheFishIsAwardedExactlyOnce', () => {
  // Given
  const initial = createPlayerSession(0);
  const attempt = replayPlayerSession(initial, [
    { type: 'start-cast' },
    ...steps(60),
    { type: 'release' },
    ...steps(512 + 119),
    { type: 'pause' },
  ]).session;
  // When
  const { session, events } = replayPlayerSession(attempt, [
    ...steps(1000),
    { type: 'start-cast' },
    { type: 'strike' },
    { type: 'resume' },
    { type: 'strike' },
    { type: 'strike' },
    { type: 'pause' },
    { type: 'resume' },
  ]);
  // Then
  expect({
    journal: session.journal,
    clock: session.fishing.clock,
    events: events.map((event) => event.type),
  }).toEqual({
    journal: [
      {
        id: 1,
        speciesId: 'roach',
        name: 'Roach',
        encounter: 'small',
        lengthMm: 284,
        weightGrams: 463,
      },
    ],
    clock: { tick: 691, paused: false },
    events: ['catch'],
  });
});

test('Given_AMissedFish_When_Recasting_Then_OnlyTheSuccessfulSecondAttemptIsRecorded', () => {
  // Given
  const initial = createPlayerSession(0);
  // When
  const { session, events } = replayPlayerSession(initial, [
    { type: 'start-cast' },
    { type: 'release' },
    ...steps(512 + 120),
    ...castAndStrike(550),
  ]);
  // Then
  expect({
    journal: session.journal,
    terminalEvents: events
      .filter((event) => event.type === 'catch' || event.type === 'miss')
      .map((event) => [event.type, event.attemptId]),
  }).toEqual({
    journal: [
      {
        id: 2,
        speciesId: 'roach',
        name: 'Roach',
        encounter: 'small',
        lengthMm: 188,
        weightGrams: 238,
      },
    ],
    terminalEvents: [
      ['miss', 1],
      ['catch', 2],
    ],
  });
});

test('Given_ACommandSequence_When_ReplayingInDifferentBatches_Then_CompleteStateAndEventsAgree', () => {
  // Given
  const initial = createPlayerSession(0);
  const first = castAndStrike(512);
  const second = castAndStrike(550);
  // When
  const whole = replayPlayerSession(initial, [...first, ...second]);
  const batchOne = replayPlayerSession(initial, first);
  const batchTwo = replayPlayerSession(batchOne.session, second);
  // Then
  expect(whole).toEqual({
    session: batchTwo.session,
    events: [...batchOne.events, ...batchTwo.events],
  });
});

test.each([
  [3152115292, 451, 'roach', 'Roach', 162, 179],
  [2701219871, 798, 'perch', 'Perch', 295, 689],
  [3774961695, 1023, 'tench', 'Tench', 348, 792],
])(
  'Given_SmallSpeciesSeed_%s_When_LandingFish_Then_AnExactJournalEntryIsRecorded',
  (seed, delay, speciesId, name, lengthMm, weightGrams) => {
    // Given
    const initial = createPlayerSession(seed);
    // When
    const { session, events } = replayPlayerSession(initial, castAndStrike(delay));
    // Then
    expect({
      journal: session.journal,
      event: events.at(-1),
    }).toEqual({
      journal: [{ id: 1, speciesId, name, encounter: 'small', lengthMm, weightGrams }],
      event: {
        type: 'catch',
        tick: delay + 60,
        catch: { id: 1, encounter: 'small' },
        attemptId: 1,
      },
    });
  },
);

function holdReel(direction: -1 | 0 | 1, count: number): FishingCommand[] {
  return [{ type: 'steer', direction }, { type: 'reel', held: true }, ...steps(count)];
}

function controlledRun(direction: -1 | 1, count: number): FishingCommand[] {
  return [
    { type: 'steer', direction },
    ...Array.from({ length: count }, (_, index): FishingCommand[] => [
      { type: 'reel', held: index < 3 || index % 3 === 2 },
      { type: 'step' },
    ]).flat(),
  ];
}

test.each([
  [2078373468, 1127, 'common-carp', 'Common carp', 844, 7914, -1, 92, 1, 69, 99, 1447],
  [4022418577, 586, 'brown-trout', 'Brown trout', 571, 2762, 1, 97, -1, 76, 88, 907],
] as const)(
  'Given_LargeSpeciesSeed_%s_When_FollowingTheControlledFightReplay_Then_TheFishIsRecordedOnce',
  (
    seed,
    delay,
    speciesId,
    name,
    lengthMm,
    weightGrams,
    firstDirection,
    firstSteps,
    runDirection,
    runSteps,
    lastSteps,
    catchTick,
  ) => {
    // Given
    const initial = createPlayerSession(seed);
    const actions: FishingCommand[] = [
      ...castAndStrike(delay),
      ...holdReel(firstDirection, firstSteps),
      ...controlledRun(runDirection, runSteps),
      ...holdReel(1, lastSteps),
    ];
    // When
    const { session, events } = replayPlayerSession(initial, actions);
    // Then
    expect({
      journal: session.journal,
      event: events.at(-1),
      phase: session.fishing.attempt.phase,
    }).toEqual({
      journal: [{ id: 1, speciesId, name, encounter: 'large-common', lengthMm, weightGrams }],
      event: {
        type: 'catch',
        tick: catchTick,
        catch: { id: 1, encounter: 'large-common' },
        attemptId: 1,
      },
      phase: 'caught',
    });
  },
);

test.each([
  ['line-break', true, 117, 1304],
  ['escape', false, 154, 1341],
] as const)(
  'Given_AHookedCarp_When_TheFishIsLostAndTheNextCastLands_Then_OnlyAttemptTwoEarnsACatch',
  (outcome, held, lossSteps, lossTick) => {
    // Given
    const initial = createPlayerSession(2078373468);
    const actions: FishingCommand[] = [
      ...castAndStrike(1127),
      { type: 'steer', direction: 0 },
      { type: 'reel', held },
      ...steps(lossSteps),
      ...castAndStrike(711),
    ];
    // When
    const { session, events } = replayPlayerSession(initial, actions);
    // Then
    expect({
      journal: session.journal,
      terminals: events.filter(
        (event) => event.type === 'catch' || event.type === 'line-break' || event.type === 'escape',
      ),
    }).toEqual({
      journal: [
        {
          id: 2,
          speciesId: 'roach',
          name: 'Roach',
          encounter: 'small',
          lengthMm: 223,
          weightGrams: 319,
        },
      ],
      terminals: [
        { type: outcome, tick: lossTick, castId: 1, attemptId: 1 },
        { type: 'catch', tick: 771, catch: { id: 1, encounter: 'small' }, attemptId: 2 },
      ],
    });
  },
);

test('Given_ANearInterruptedLargeFight_When_PausedAndResumed_Then_TheExactFishFightAndJournalAreUnchanged', () => {
  // Given
  const before = replayPlayerSession(createPlayerSession(2078373468), [
    ...castAndStrike(1127),
    ...holdReel(-1, 50),
  ]).session;
  // When
  const result = replayPlayerSession(before, [
    { type: 'pause' },
    { type: 'start-cast' },
    { type: 'reel', held: false },
    { type: 'steer', direction: 1 },
    ...steps(1000),
    { type: 'resume' },
  ]);
  // Then
  expect(result).toEqual({ session: before, events: [] });
});

test.each([-1, 1.5, Number.MAX_SAFE_INTEGER])(
  'Given_UnsafeAttemptIdentity_%s_When_StartingACast_Then_TheSessionRejectsIt',
  (attemptId) => {
    // Given
    const invalid = { ...createPlayerSession(0), attemptId };
    // When
    const start = () => replayPlayerSession(invalid, [{ type: 'start-cast' }]);
    // Then
    expect(start).toThrow(RangeError);
  },
);
