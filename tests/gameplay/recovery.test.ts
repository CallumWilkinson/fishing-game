import { isDeepStrictEqual } from 'node:util';
import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { createFishingCheckpoint, parseFishingCheckpoint } from '../../src/fishing-checkpoint';
import {
  createFishing,
  replayFishing,
  type Encounter,
  type FishingCommand,
  type FishingState,
} from '../../src/sim/fishing';

const seed = 2083511908;
const release: FishingCommand[] = [{ type: 'start-cast' }, { type: 'release' }];
const strike: FishingCommand = { type: 'strike' };
const resume: FishingCommand = { type: 'resume' };

function steps(count: number): FishingCommand[] {
  return Array.from({ length: count }, () => ({ type: 'step' }));
}

function restore(state: FishingState): FishingState {
  return parseFishingCheckpoint(JSON.parse(JSON.stringify(createFishingCheckpoint(state)))).state;
}

function atBite(encounter: Encounter, elapsed = 600) {
  return replayFishing(createFishing(seed, encounter), [...release, ...steps(elapsed)]).state;
}

function hooked() {
  return replayFishing(atBite('large-common'), [strike]).state;
}

function playFight(state: FishingState) {
  const events = [];
  const started = state.clock.tick;
  while (state.attempt.phase === 'fighting' && state.clock.tick - started < 900) {
    const fish = state.attempt.fight;
    const result = replayFishing(state, [
      { type: 'reel', held: !fish.running },
      { type: 'steer', direction: fish.direction === 1 ? -1 : 1 },
      ...steps(fish.remainingSteps),
    ]);
    events.push(...result.events);
    state = result.state;
  }
  return { state, events };
}

test('Given_LastValidBiteStep_When_RestoringAfterLongPause_Then_StrikeStillLands', () => {
  // Given
  const initial = atBite('small', 719);
  const uninterrupted = replayFishing(initial, [strike]);
  // When
  const paused = replayFishing(initial, [{ type: 'pause' }, strike, ...steps(1500)]).state;
  const checkpoint = restore(paused);
  const resumed = replayFishing(checkpoint, [resume, resume, strike]);
  // Then
  expect({ checkpoint, resumed: resumed.state, events: resumed.events }).toEqual({
    checkpoint: { ...initial, clock: { tick: 719, paused: true } },
    resumed: uninterrupted.state,
    events: [{ type: 'catch', tick: 719, catch: { id: 1, encounter: 'small' } }],
  });
});

test('Given_AFightBeforeDirectionChange_When_RestoringAfterLongPause_Then_NextMovementAndCatchMatch', () => {
  // Given
  const initial = replayFishing(hooked(), [
    { type: 'reel', held: true },
    { type: 'steer', direction: 1 },
    ...steps(118),
  ]).state;
  const uninterrupted = replayFishing(initial, steps(1));
  // When
  const stopped = replayFishing(initial, [
    { type: 'pause' },
    { type: 'reel', held: false },
    { type: 'steer', direction: -1 },
    ...steps(1500),
  ]);
  const checkpoint = restore(stopped.state);
  const resumed = replayFishing(checkpoint, [resume, resume, ...steps(1)]);
  const caught = playFight(resumed.state);
  // Then
  expect({
    checkpoint,
    whileAway: stopped.events,
    next: resumed.state,
    movement: resumed.events,
    result: caught.state,
    events: caught.events,
  }).toEqual({
    checkpoint: { ...initial, clock: { tick: 718, paused: true } },
    whileAway: [],
    next: uninterrupted.state,
    movement: [{ type: 'movement', tick: 719, castId: 1, running: true, direction: -1 }],
    result: playFight(uninterrupted.state).state,
    events: [
      { type: 'movement', tick: 799, castId: 1, running: false, direction: 1 },
      { type: 'movement', tick: 908, castId: 1, running: true, direction: 1 },
      { type: 'movement', tick: 991, castId: 1, running: false, direction: 1 },
      { type: 'catch', tick: 1004, catch: { id: 1, encounter: 'large-common' } },
    ],
  });
});

test('Given_ASettledCatch_When_RestoringAndResumingTwiceBeforeAnotherCatch_Then_EachPaysOnce', () => {
  // Given
  const first = replayFishing(atBite('small'), [strike]);
  // When
  const restored = restore(replayFishing(first.state, [{ type: 'pause' }]).state);
  const next = replayFishing(restored, [resume, resume, strike, ...release, ...steps(386), strike]);
  const events = [...first.events, ...next.events];
  const rewards = events.filter((event) => event.type === 'catch').map((event) => event.catch.id);
  // Then
  expect({
    caught: next.state.catches,
    rewards,
    activeTick: next.state.clock.tick,
    events: events.filter((event) => event.type === 'catch'),
  }).toEqual({
    caught: [
      { id: 1, encounter: 'small' },
      { id: 2, encounter: 'small' },
    ],
    rewards: [1, 2],
    activeTick: 986,
    events: [
      { type: 'catch', tick: 600, catch: { id: 1, encounter: 'small' } },
      { type: 'catch', tick: 986, catch: { id: 2, encounter: 'small' } },
    ],
  });
});

const attemptStates = [
  ['Idle', () => createFishing(seed, 'small')],
  [
    'Casting',
    () => replayFishing(createFishing(seed, 'small'), [{ type: 'start-cast' }, ...steps(7)]).state,
  ],
  ['Waiting', () => atBite('small', 300)],
  ['Biting', () => atBite('small')],
  ['Fighting', hooked],
  ['Missed', () => atBite('small', 720)],
  ['Caught', () => replayFishing(atBite('small'), [strike]).state],
  [
    'BrokenLine',
    () => replayFishing(hooked(), [{ type: 'reel', held: true }, ...steps(144)]).state,
  ],
  ['Escaped', () => replayFishing(hooked(), steps(154)).state],
] as const;

test.each(attemptStates)(
  'Given_%sAttempt_When_RoundTrippingCheckpoint_Then_FullStateSurvives',
  (_, makeState) => {
    // Given
    const initial = makeState();
    // When
    const restored = restore(initial);
    // Then
    expect(restored).toEqual(initial);
  },
);

test.each(attemptStates)(
  'Given_Paused%sAttempt_When_TryingGameplayInputs_Then_OnlyResumeCanUnfreezeIt',
  (_, makeState) => {
    // Given
    const initial = makeState();
    // When
    const paused = replayFishing(initial, [
      { type: 'pause' },
      { type: 'pause' },
      { type: 'aim', direction: 23 },
      ...release,
      strike,
      { type: 'reel', held: true },
      { type: 'steer', direction: -1 },
      ...steps(1500),
    ]);
    const resumed = replayFishing(restore(paused.state), [resume, resume]);
    // Then
    expect({ paused: paused.state, events: paused.events, resumed: resumed.state }).toEqual({
      paused: { ...initial, clock: { ...initial.clock, paused: true } },
      events: [],
      resumed: initial,
    });
  },
);

type Checkpoint = ReturnType<typeof createFishingCheckpoint>;

function changeState(good: Checkpoint, change: object) {
  return { ...good, state: { ...good.state, ...change } };
}

function changeFight(good: Checkpoint, change: object) {
  if (good.state.attempt.phase !== 'fighting') throw new Error('Expected a hooked fish');
  return changeState(good, {
    attempt: { ...good.state.attempt, fight: { ...good.state.attempt.fight, ...change } },
  });
}

test.each([
  ['UnsupportedVersion', (good: Checkpoint) => ({ ...good, version: 2 })],
  ['PartialState', (good: Checkpoint) => ({ version: 1, state: { clock: good.state.clock } })],
  ['NegativeTick', (good: Checkpoint) => changeState(good, { clock: { tick: -1, paused: true } })],
  ['RandomOverflow', (good: Checkpoint) => changeState(good, { randomState: 2 ** 32 })],
  ['WrongFish', (good: Checkpoint) => changeState(good, { encounter: 'small' })],
  ['WrongCastId', (good: Checkpoint) => changeState(good, { nextCastId: 3 })],
  ['TerminalTension', (good: Checkpoint) => changeFight(good, { tension: 100 })],
  ['ImpossibleTension', (good: Checkpoint) => changeFight(good, { tension: 60 })],
  ['ImpossibleDistance', (good: Checkpoint) => changeFight(good, { distance: 1001 })],
  ['WrongDirection', (good: Checkpoint) => changeFight(good, { direction: 1 })],
  ['WrongRemainingTime', (good: Checkpoint) => changeFight(good, { remainingSteps: 1 })],
  ['TerminalSlack', (good: Checkpoint) => changeFight(good, { slackSteps: 120 })],
  [
    'FutureHook',
    (good: Checkpoint) => changeState(good, { attempt: { ...good.state.attempt, hookedAt: 601 } }),
  ],
  [
    'UnlandedCatch',
    (good: Checkpoint) => changeState(good, { catches: [{ id: 1, encounter: 'large-common' }] }),
  ],
] as const)('Given_%sCheckpoint_When_Parsing_Then_ItIsRejected', (_, invalidate) => {
  // Given
  const good = createFishingCheckpoint(hooked());
  // When
  const invalid = invalidate(good);
  // Then
  expect(() => parseFishingCheckpoint(invalid)).toThrow();
});

test.each([
  [0, 1],
  [30, 0.01],
])(
  'Given_CastReleasedAt%s_When_ImportingAlteredCharge_Then_CheckpointIsRejected',
  (hold, distance) => {
    // Given
    const cast = replayFishing(createFishing(seed, 'small'), [
      { type: 'start-cast' },
      ...steps(hold),
      { type: 'release' },
    ]).state;
    const good = createFishingCheckpoint(cast);
    if (good.state.attempt.phase !== 'waiting') throw new Error('Expected a waiting attempt');
    // When
    const invalid = changeState(good, {
      attempt: { ...good.state.attempt, cast: { ...good.state.attempt.cast, distance } },
    });
    // Then
    expect(() => parseFishingCheckpoint(invalid)).toThrow();
  },
);

test.each([
  ['IncreasedDistance', { distance: 1003 }],
  ['ExcessTension', { tension: 42 }],
  ['UntiredFish', { stamina: 260 }],
] as const)('Given_FirstRestStep_When_Importing%s_Then_CheckpointIsRejected', (_, change) => {
  // Given
  const initial = replayFishing(hooked(), steps(1)).state;
  const good = createFishingCheckpoint(initial);
  // When
  const invalid = changeFight(good, change);
  // Then
  expect(() => parseFishingCheckpoint(invalid)).toThrow();
});

test.each([
  ['Clock', { clock: { tick: Number.MAX_SAFE_INTEGER, paused: false } }],
  ['StrikeWindow', { strikeWindowSteps: Number.MAX_SAFE_INTEGER }],
  ['CastIdentity', { nextCastId: Number.MAX_SAFE_INTEGER }],
] as const)('Given_UnsafeNextStep%s_When_ImportingCheckpoint_Then_ItIsRejected', (_, change) => {
  // Given
  const good = createFishingCheckpoint(
    replayFishing(createFishing(seed, 'small'), [{ type: 'start-cast' }]).state,
  );
  // When
  const invalid = changeState(good, change);
  // Then
  expect(() => parseFishingCheckpoint(invalid)).toThrow();
});

test('Given_UnrepresentableStrikeWindow_When_CreatingFishing_Then_ItIsRejected', () => {
  // Given
  const window = Number.MAX_SAFE_INTEGER;
  // When
  const create = () => createFishing(seed, 'small', window);
  // Then
  expect(create).toThrow(RangeError);
});

test('Given_TwoSettledCatches_When_DuplicatingTheFirstLedgerEntry_Then_CheckpointIsRejected', () => {
  // Given
  const first = replayFishing(atBite('small'), [strike]).state;
  const second = replayFishing(first, [...release, ...steps(386), strike]).state;
  const good = createFishingCheckpoint(second);
  // When
  const invalid = changeState(good, {
    catches: [
      { id: 1, encounter: 'small' },
      { id: 1, encounter: 'small' },
      { id: 2, encounter: 'small' },
    ],
  });
  // Then
  expect(() => parseFishingCheckpoint(invalid)).toThrow();
});

test('Given_SettledCatchCheckpoint_When_RemovingItsLedgerEntry_Then_ItIsRejected', () => {
  // Given
  const caught = replayFishing(atBite('small'), [strike]).state;
  const good = createFishingCheckpoint(caught);
  // When
  const invalid = changeState(good, { catches: [] });
  // Then
  expect(() => parseFishingCheckpoint(invalid)).toThrow();
});

test('Given_CastWithUnfinishedBiteDelay_When_ImportingExpiredOrAlteredTimer_Then_CheckpointsAreRejected', () => {
  // Given
  const good = createFishingCheckpoint(atBite('small', 300));
  // When
  const invalid = [
    { ...good, state: { ...good.state, clock: { tick: 600, paused: false } } },
    { ...good, state: { ...good.state, attempt: { ...good.state.attempt, biteAt: 601 } } },
  ];
  // Then
  expect(
    invalid.map((input) => {
      try {
        parseFishingCheckpoint(input);
        return true;
      } catch {
        return false;
      }
    }),
  ).toEqual([false, false]);
});

// The model tracks active time, sequential cast ids, legal phases and awards.
// It predicts outcomes from the chosen strategy, not from simulator events.
const scenario = fc.record({
  outcome: fc.constantFrom('missed', 'caught', 'line-break', 'escape'),
  hold: fc.integer({ min: 0, max: 70 }),
  strikeDelay: fc.integer({ min: 0, max: 119 }),
  awaySteps: fc.integer({ min: 121, max: 300 }),
});

function nextDraw(random: number): number {
  return Number((1664525n * BigInt(random) + 1013904223n) % 4294967296n);
}

test('Given_GeneratedAttempts_When_PausingAndRestoring_Then_ActiveTimeAndUniqueAwardsMatchModel', async () => {
  // Given
  const scenarios = fc.array(scenario, { minLength: 2, maxLength: 4 });
  // When
  const property = fc.asyncProperty(
    fc.integer({ min: 0, max: 0xffffffff }),
    scenarios,
    (random, attempts) => {
      let state = createFishing(random, 'large-common');
      let activeTick = 0;
      let nextId = 1;
      const awarded: number[] = [];
      const expectedAwards: number[] = [];
      function apply(commands: FishingCommand[]) {
        const result = replayFishing(state, commands);
        state = result.state;
        awarded.push(
          ...result.events.filter((event) => event.type === 'catch').map((event) => event.catch.id),
        );
        return result.events;
      }
      const phase = () => state.attempt.phase;
      for (const attempt of attempts) {
        apply([{ type: 'start-cast' }, ...steps(attempt.hold)]);
        activeTick += attempt.hold;
        if (phase() !== 'casting' || state.clock.tick !== activeTick) return false;
        const draw = nextDraw(state.randomState);
        const wait = 300 + Math.floor((draw * 901) / 4294967296);
        apply([{ type: 'release' }, ...steps(wait + attempt.strikeDelay)]);
        activeTick += wait + attempt.strikeDelay;
        if (
          phase() !== 'biting' ||
          state.clock.tick !== activeTick ||
          state.randomState !== draw ||
          state.nextCastId !== nextId + 1
        )
          return false;

        const before = state;
        const ignored = apply([{ type: 'pause' }, strike, ...steps(attempt.awaySteps)]);
        state = restore(state);
        if (
          ignored.length ||
          !isDeepStrictEqual(state, { ...before, clock: { tick: activeTick, paused: true } })
        )
          return false;
        apply([resume, resume]);
        if (!isDeepStrictEqual(state, before)) return false;

        if (attempt.outcome === 'missed') {
          const remaining = 120 - attempt.strikeDelay;
          apply(steps(remaining));
          activeTick += remaining;
        } else {
          apply([strike]);
          if (phase() !== 'fighting') return false;
          const beforeFight = state;
          apply([{ type: 'pause' }, { type: 'reel', held: true }, ...steps(attempt.awaySteps)]);
          state = restore(state);
          apply([resume, resume]);
          if (!isDeepStrictEqual(state, beforeFight)) return false;

          let elapsed = 0;
          while (state.attempt.phase === 'fighting' && elapsed < 900) {
            const fish = state.attempt.fight;
            if (fish.tension < 0 || fish.distance < 0 || fish.stamina < 0) return false;
            const held =
              attempt.outcome === 'line-break' || (attempt.outcome === 'caught' && !fish.running);
            apply([
              { type: 'reel', held },
              { type: 'steer', direction: fish.direction === 1 ? -1 : 1 },
              ...steps(1),
            ]);
            elapsed++;
          }
          activeTick += elapsed;
          if (attempt.outcome === 'caught') expectedAwards.push(nextId);
        }
        if (
          phase() !== attempt.outcome ||
          state.clock.tick !== activeTick ||
          !isDeepStrictEqual(awarded, expectedAwards)
        )
          return false;
        const settled = state;
        apply([{ type: 'pause' }, ...steps(attempt.awaySteps)]);
        state = restore(state);
        apply([resume, resume, strike]);
        if (
          !isDeepStrictEqual(state, settled) ||
          !isDeepStrictEqual(
            state.catches.map((caught) => caught.id),
            expectedAwards,
          )
        )
          return false;
        nextId++;
      }
      return true;
    },
  );
  // Then
  await expect(fc.assert(property, { seed: 41935, numRuns: 40 })).resolves.toBeUndefined();
});
