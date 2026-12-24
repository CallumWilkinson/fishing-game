import { expect, test } from 'vitest';
import { createFishing, replayFishing, type FishingCommand } from '../../src/sim/fishing';

function steps(count: number): FishingCommand[] {
  return Array.from({ length: count }, () => ({ type: 'step' }));
}

function cast(holdSteps: number, direction: number): FishingCommand[] {
  return [
    { type: 'aim', direction },
    { type: 'start-cast' },
    ...steps(holdSteps),
    { type: 'release' },
  ];
}

// The seed produces the independently calculated LCG state 1430066803,
// giving a 600-step delay. Expected times below are not read from the game.
const tenSecondSeed = 2083511908;

test.each([
  ['ShortHold', 15, 0.25],
  ['LongHold', 45, 0.75],
  ['FullHold', 60, 1],
  ['ExtendedHold', 100, 1],
])('Given_%s_When_ReleasingCast_Then_DistanceIsCappedAndAimPreserved', (_, hold, distance) => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small');
  // When
  const result = replayFishing(initial, cast(hold, 35));
  // Then
  expect({ attempt: result.state.attempt, events: result.events }).toEqual({
    attempt: {
      phase: 'waiting',
      cast: { id: 1, direction: 35, distance, releasedAt: hold },
      biteAt: hold + 600,
    },
    events: [
      { type: 'cast', tick: hold, cast: { id: 1, direction: 35, distance, releasedAt: hold } },
    ],
  });
});

test('Given_ChargingCast_When_ChangingAimAndPressingCastAgain_Then_OriginalHoldAndFinalAimApply', () => {
  // Given
  const actions: FishingCommand[] = [
    { type: 'aim', direction: 15 },
    { type: 'start-cast' },
    ...steps(20),
    { type: 'start-cast' },
    { type: 'aim', direction: 55 },
    ...steps(40),
    { type: 'release' },
  ];
  // When
  const result = replayFishing(createFishing(tenSecondSeed, 'small'), actions);
  // Then
  expect(result.state.attempt).toEqual({
    phase: 'waiting',
    cast: { id: 1, direction: 55, distance: 1, releasedAt: 60 },
    biteAt: 660,
  });
});

test('Given_IdleRod_When_StrikingOrReleasingWithoutCasting_Then_NoAttemptOrRandomDrawOccurs', () => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small');
  // When
  const result = replayFishing(initial, [{ type: 'release' }, { type: 'strike' }]);
  // Then
  expect({ state: result.state, events: result.events }).toEqual({ state: initial, events: [] });
});

test.each([
  ['Minimum', 634785765, 300, 0],
  ['Maximum', 653637408, 1200, 4294967295],
])(
  'Given_SeedAt%sDelay_When_WaitingFromRelease_Then_OneBiteOccursAtTheBound',
  (_, seed, delay, nextRandomState) => {
    // Given
    const initial = createFishing(seed, 'small');
    const released = replayFishing(initial, cast(30, 20));
    // When
    const beforeBite = replayFishing(released.state, steps(delay - 1));
    const atBite = replayFishing(beforeBite.state, steps(2));
    // Then
    expect({
      before: beforeBite.state.attempt,
      earlyEvents: beforeBite.events,
      laterEvents: atBite.events,
      randomState: atBite.state.randomState,
    }).toEqual({
      before: {
        phase: 'waiting',
        cast: { id: 1, direction: 20, distance: 0.5, releasedAt: 30 },
        biteAt: 30 + delay,
      },
      earlyEvents: [],
      laterEvents: [{ type: 'bite', tick: 30 + delay, castId: 1 }],
      randomState: nextRandomState,
    });
  },
);

test('Given_WaitingForABite_When_StrikingEarlyAndLate_Then_OnlyOneMissIsRecorded', () => {
  // Given
  const actions: FishingCommand[] = [
    ...cast(0, 25),
    ...steps(10),
    { type: 'strike' },
    { type: 'release' },
    { type: 'start-cast' },
    { type: 'aim', direction: 80 },
    ...steps(710),
    { type: 'strike' },
    ...steps(200),
  ];
  // When
  const result = replayFishing(createFishing(tenSecondSeed, 'small'), actions);
  // Then
  expect({
    attempt: result.state.attempt,
    direction: result.state.direction,
    catches: result.state.catches,
    randomState: result.state.randomState,
    events: result.events,
  }).toEqual({
    attempt: { phase: 'missed', cast: { id: 1, direction: 25, distance: 0, releasedAt: 0 } },
    direction: 25,
    catches: [],
    randomState: 1430066803,
    events: [
      { type: 'cast', tick: 0, cast: { id: 1, direction: 25, distance: 0, releasedAt: 0 } },
      { type: 'bite', tick: 600, castId: 1 },
      { type: 'miss', tick: 720, castId: 1 },
    ],
  });
});

test.each([
  ['FirstStep', 600],
  ['LastStep', 719],
])('Given_DefaultStrikeWindow_When_StrikingOn%s_Then_SmallCatchLandsImmediately', (_, strikeAt) => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small');
  const actions: FishingCommand[] = [
    ...cast(0, 10),
    ...steps(strikeAt),
    { type: 'strike' },
    { type: 'strike' },
  ];
  // When
  const result = replayFishing(initial, actions);
  // Then
  expect({
    attempt: result.state.attempt,
    catches: result.state.catches,
    events: result.events,
  }).toEqual({
    attempt: { phase: 'caught', cast: { id: 1, direction: 10, distance: 0, releasedAt: 0 } },
    catches: [{ id: 1, encounter: 'small' }],
    events: [
      { type: 'cast', tick: 0, cast: { id: 1, direction: 10, distance: 0, releasedAt: 0 } },
      { type: 'bite', tick: 600, castId: 1 },
      { type: 'catch', tick: strikeAt, catch: { id: 1, encounter: 'small' } },
    ],
  });
});

test.each([
  ['Default', 120, 720],
  ['Short', 60, 660],
])(
  'Given_%sStrikeWindow_When_StrikingAtFirstExpiredStep_Then_TheAttemptMisses',
  (_, window, strikeAt) => {
    // Given
    const initial = createFishing(tenSecondSeed, 'small', window);
    const released = replayFishing(initial, cast(0, 0));
    // When
    const result = replayFishing(released.state, [...steps(strikeAt), { type: 'strike' }]);
    // Then
    expect({
      phase: result.state.attempt.phase,
      catches: result.state.catches,
      events: result.events,
    }).toEqual({
      phase: 'missed',
      catches: [],
      events: [
        { type: 'bite', tick: 600, castId: 1 },
        { type: 'miss', tick: strikeAt, castId: 1 },
      ],
    });
  },
);

test('Given_ShortStrikeWindow_When_StrikingOnLastValidStep_Then_TheCatchLands', () => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small', 60);
  const released = replayFishing(initial, cast(0, 0));
  // When
  const result = replayFishing(released.state, [...steps(659), { type: 'strike' }]);
  // Then
  expect(result.events).toEqual([
    { type: 'bite', tick: 600, castId: 1 },
    { type: 'catch', tick: 659, catch: { id: 1, encounter: 'small' } },
  ]);
});

test.each([0, -1, 1.5, Infinity])(
  'Given_InvalidStrikeWindow%s_When_CreatingSimulation_Then_RejectsWindow',
  (window) => {
    // Given
    const create = () => createFishing(tenSecondSeed, 'small', window);
    // When
    const result = create;
    // Then
    expect(result).toThrow(RangeError);
  },
);

test('Given_LargeFishBiting_When_StrikingAndTryingToRecast_Then_FightStartsWithoutAward', () => {
  // Given
  const initial = createFishing(tenSecondSeed, 'large-common');
  const released = replayFishing(initial, cast(0, 10));
  // When
  const result = replayFishing(released.state, [
    ...steps(600),
    { type: 'strike' },
    { type: 'strike' },
    { type: 'start-cast' },
    { type: 'release' },
    { type: 'aim', direction: 45 },
    ...steps(120),
  ]);
  // Then
  expect({
    attempt: result.state.attempt,
    catches: result.state.catches,
    direction: result.state.direction,
    events: result.events,
  }).toEqual({
    attempt: {
      phase: 'fighting',
      cast: { id: 1, direction: 10, distance: 0, releasedAt: 0 },
      hookedAt: 600,
      fight: {
        distance: 1003,
        tension: 0,
        stamina: 240,
        slackSteps: 86,
        running: true,
        direction: -1,
        remainingSteps: 79,
        reeling: false,
        steering: 0,
      },
    },
    catches: [],
    direction: 10,
    events: [
      { type: 'bite', tick: 600, castId: 1 },
      { type: 'hooked', tick: 600, castId: 1 },
      { type: 'movement', tick: 719, castId: 1, running: true, direction: -1 },
    ],
  });
});

test('Given_ActiveBite_When_TryingToRecast_Then_TheStrikeWindowRemainsIntact', () => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small');
  const biting = replayFishing(initial, [...cast(0, 10), ...steps(600)]);
  // When
  const result = replayFishing(biting.state, [
    { type: 'start-cast' },
    { type: 'release' },
    { type: 'aim', direction: 20 },
  ]);
  // Then
  expect(result.state).toEqual(biting.state);
});

test('Given_CaughtFish_When_CastingAgain_Then_PreviousCatchRemainsAndNewTimerIsSeeded', () => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small');
  const first = replayFishing(initial, [...cast(0, 10), ...steps(600), { type: 'strike' }]);
  // When
  const result = replayFishing(first.state, cast(30, 20));
  // Then
  expect({
    attempt: result.state.attempt,
    catches: result.state.catches,
    randomState: result.state.randomState,
    events: result.events,
  }).toEqual({
    attempt: {
      phase: 'waiting',
      cast: { id: 2, direction: 20, distance: 0.5, releasedAt: 630 },
      biteAt: 630 + 386,
    },
    catches: [{ id: 1, encounter: 'small' }],
    randomState: 414574902,
    events: [
      { type: 'cast', tick: 630, cast: { id: 2, direction: 20, distance: 0.5, releasedAt: 630 } },
    ],
  });
});

test('Given_MissedFish_When_StartingAnotherCast_Then_ThePreviousAttemptClears', () => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small');
  const missed = replayFishing(initial, [...cast(0, 10), ...steps(720)]);
  // When
  const result = replayFishing(missed.state, [
    { type: 'aim', direction: 45 },
    { type: 'start-cast' },
  ]);
  // Then
  expect({
    attempt: result.state.attempt,
    direction: result.state.direction,
    catches: result.state.catches,
  }).toEqual({
    attempt: { phase: 'casting', startedAt: 720 },
    direction: 45,
    catches: [],
  });
});

test('Given_RecordedInputsAtTheSameStep_When_ReplayingInDifferentBatchSizes_Then_EventsAndStateMatch', () => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small');
  const actions: FishingCommand[] = [
    { type: 'start-cast' },
    { type: 'aim', direction: 45 },
    { type: 'release' },
    { type: 'aim', direction: 10 },
    ...steps(600),
    { type: 'strike' },
    { type: 'start-cast' },
    { type: 'release' },
  ];
  const whole = replayFishing(initial, actions);
  // When
  const individually = actions.reduce(
    (previous, action) => {
      const next = replayFishing(previous.state, [action]);
      return {
        state: next.state,
        events: [...previous.events, ...next.events],
        inputs: [...previous.inputs, ...next.inputs],
      };
    },
    replayFishing(initial, []),
  );
  const first = replayFishing(initial, actions.slice(0, 2));
  const second = replayFishing(first.state, actions.slice(2, 604));
  const third = replayFishing(second.state, actions.slice(604));
  const batched = {
    state: third.state,
    events: [...first.events, ...second.events, ...third.events],
    inputs: [...first.inputs, ...second.inputs, ...third.inputs],
  };
  // Then
  expect({ individually, batched, inputs: whole.inputs }).toEqual({
    individually: whole,
    batched: whole,
    inputs: [
      { tick: 0, input: { type: 'start-cast' } },
      { tick: 0, input: { type: 'aim', direction: 45 } },
      { tick: 0, input: { type: 'release' } },
      { tick: 0, input: { type: 'aim', direction: 10 } },
      { tick: 600, input: { type: 'strike' } },
      { tick: 600, input: { type: 'start-cast' } },
      { tick: 600, input: { type: 'release' } },
    ],
  });
});

test('Given_TwoCastsOfTheSameFishType_When_StrikingAtTheOldAndNewTimes_Then_OnlyTwoDistinctCatchesLand', () => {
  // Given
  const initial = createFishing(tenSecondSeed, 'small');
  const first = replayFishing(initial, [...cast(0, 10), ...steps(600), { type: 'strike' }]);
  // When
  const second = replayFishing(first.state, [
    ...cast(30, 20),
    ...steps(90),
    { type: 'strike' }, // The first attempt's old expiry at step 720.
    ...steps(296),
    { type: 'strike' }, // The second bite occurs at step 1016.
    { type: 'strike' },
  ]);
  // Then
  expect({
    catches: second.state.catches,
    events: second.events,
    phase: second.state.attempt.phase,
  }).toEqual({
    catches: [
      { id: 1, encounter: 'small' },
      { id: 2, encounter: 'small' },
    ],
    events: [
      { type: 'cast', tick: 630, cast: { id: 2, direction: 20, distance: 0.5, releasedAt: 630 } },
      { type: 'bite', tick: 1016, castId: 2 },
      { type: 'catch', tick: 1016, catch: { id: 2, encounter: 'small' } },
    ],
    phase: 'caught',
  });
});

test('Given_RecordedAimInput_When_CallerChangesOriginalCommand_Then_ReplayKeepsOriginalDirection', () => {
  // Given
  const aim = { type: 'aim' as const, direction: 30 };
  const result = replayFishing(createFishing(tenSecondSeed, 'small'), [aim]);
  // When
  aim.direction = 90;
  // Then
  expect(result.inputs).toEqual([{ tick: 0, input: { type: 'aim', direction: 30 } }]);
});
