import { expect, test } from 'vitest';
import { advance } from '../../src/sim/clock';
import { advanceFight, type Fight } from '../../src/sim/fight';
import {
  createFishing,
  replayFishing,
  type FishingCommand,
  type FishingState,
} from '../../src/sim/fishing';

const replaySeed = 2083511908;

function steps(count: number): FishingCommand[] {
  return Array.from({ length: count }, () => ({ type: 'step' }));
}

function hook(seed = replaySeed): FishingState {
  const initial = createFishing(seed, 'large-common');
  const cast = replayFishing(initial, [{ type: 'start-cast' }, { type: 'release' }]);
  if (cast.state.attempt.phase !== 'waiting') throw new Error('Expected released cast');
  return replayFishing(cast.state, [...steps(cast.state.attempt.biteAt), { type: 'strike' }]).state;
}

function fighting(state: FishingState): Fight {
  if (state.attempt.phase !== 'fighting') throw new Error('Expected hooked fish');
  return state.attempt.fight;
}

// This is a simple player strategy: react only at visible movement changes.
// It never modifies the fish or requests a catch directly.
function playFight(initial: FishingState, counterSteer: boolean) {
  let state = initial;
  const moments: {
    elapsed: number;
    distance: number;
    tension: number;
    stamina: number;
    direction: number;
  }[] = [];
  const events = [];
  while (state.attempt.phase === 'fighting' && state.clock.tick - initial.clock.tick < 900) {
    const fish = state.attempt.fight;
    moments.push({
      elapsed: state.clock.tick - initial.clock.tick,
      distance: fish.distance,
      tension: fish.tension,
      stamina: fish.stamina,
      direction: fish.direction,
    });
    const replay = replayFishing(state, [
      { type: 'reel', held: !fish.running },
      { type: 'steer', direction: counterSteer ? (fish.direction === 1 ? -1 : 1) : fish.direction },
      ...steps(fish.remainingSteps),
    ]);
    events.push(...replay.events);
    state = replay.state;
  }
  // The endpoint is the outcome event, not the end of the input batch.
  const caught = events.find((event) => event.type === 'catch');
  return { state, moments, duration: caught ? caught.tick - initial.clock.tick : null, events };
}

test('Given_SeededLargeFish_When_HoldingReelThroughRun_Then_LineBreaksAtLimitWithoutCatch', () => {
  // Given
  const initial = hook();
  // When
  const before = replayFishing(initial, [{ type: 'reel', held: true }, ...steps(143)]);
  const after = replayFishing(before.state, [...steps(1), { type: 'strike' }, ...steps(100)]);
  // Then
  expect({
    tension: fighting(before.state).tension,
    beforeCatch: before.state.catches,
    outcome: after.state.attempt.phase,
    catches: after.state.catches,
    events: after.events,
  }).toEqual({
    tension: 98,
    beforeCatch: [],
    outcome: 'line-break',
    catches: [],
    events: [{ type: 'line-break', tick: 744, castId: 1 }],
  });
});

test('Given_SameSeededLargeFish_When_AllowingSustainedSlack_Then_EscapesExactlyAtLimit', () => {
  // Given
  const initial = hook();
  // When
  const before = replayFishing(initial, steps(153));
  const after = replayFishing(before.state, [...steps(1), { type: 'strike' }, ...steps(100)]);
  // Then
  expect({
    slack: fighting(before.state).slackSteps,
    tension: fighting(before.state).tension,
    outcome: after.state.attempt.phase,
    catches: after.state.catches,
    events: after.events,
  }).toEqual({
    slack: 119,
    tension: 0,
    outcome: 'escape',
    catches: [],
    events: [{ type: 'escape', tick: 754, castId: 1 }],
  });
});

test('Given_PausedHookedFish_When_SteppingBeyondEscapeTime_Then_FightAndRandomStateRemainUnchanged', () => {
  // Given
  const initial = hook();
  const paused = { ...initial, clock: advance(initial.clock, 'pause') };
  // When
  const result = replayFishing(paused, steps(154));
  // Then
  expect(result).toEqual({ state: paused, events: [], inputs: [] });
});

test('Given_PausedHookedFish_When_ChangingReelAndSteering_Then_GameplayStateRemainsUnchanged', () => {
  // Given
  const initial = hook();
  const paused = { ...initial, clock: advance(initial.clock, 'pause') };
  // When
  const result = replayFishing(paused, [
    { type: 'reel', held: true },
    { type: 'steer', direction: 1 },
  ]);
  // Then
  expect({ state: result.state, events: result.events }).toEqual({ state: paused, events: [] });
});

test('Given_SameSeededLargeFish_When_ReelingAndCounterSteering_Then_LandsOnceInTargetTime', () => {
  // Given
  const initial = hook();
  // When
  const result = playFight(initial, true);
  const after = replayFishing(result.state, [{ type: 'strike' }, ...steps(100)]);
  // Then
  expect({
    phase: after.state.attempt.phase,
    catches: after.state.catches,
    duration: result.duration,
    moments: result.moments,
    events: result.events,
    laterEvents: after.events,
  }).toEqual({
    phase: 'caught',
    catches: [{ id: 1, encounter: 'large-common' }],
    duration: 404,
    events: [
      { type: 'movement', tick: 719, castId: 1, running: true, direction: -1 },
      { type: 'movement', tick: 799, castId: 1, running: false, direction: 1 },
      { type: 'movement', tick: 908, castId: 1, running: true, direction: 1 },
      { type: 'movement', tick: 991, castId: 1, running: false, direction: 1 },
      { type: 'catch', tick: 1004, catch: { id: 1, encounter: 'large-common' } },
    ],
    laterEvents: [],
    moments: [
      { elapsed: 0, distance: 1000, tension: 40, stamina: 260, direction: -1 },
      { elapsed: 119, distance: 405, tension: 50, stamina: 141, direction: -1 },
      { elapsed: 199, distance: 485, tension: 0, stamina: 111, direction: 1 },
      { elapsed: 308, distance: 0, tension: 50, stamina: 21, direction: 1 },
      { elapsed: 391, distance: 83, tension: 0, stamina: 0, direction: 1 },
    ],
  });
});

test('Given_SameRunAndReelInputs_When_CounterSteeringRatherThanFollowing_Then_LosesLessGround', () => {
  // Given
  const initial = hook();
  const rest = replayFishing(initial, [{ type: 'reel', held: true }, ...steps(119)]).state;
  // When
  const counter = replayFishing(rest, [
    { type: 'reel', held: false },
    { type: 'steer', direction: 1 },
    ...steps(80),
  ]).state;
  const following = replayFishing(rest, [
    { type: 'reel', held: false },
    { type: 'steer', direction: -1 },
    ...steps(80),
  ]).state;
  // Then
  expect({ counter: fighting(counter), followingDistance: fighting(following).distance }).toEqual({
    counter: {
      distance: 485,
      tension: 0,
      stamina: 111,
      slackSteps: 36,
      running: false,
      direction: 1,
      remainingSteps: 109,
      reeling: false,
      steering: 1,
    },
    followingDistance: 645,
  });
});

test.each([
  [634785765, 386],
  [653637408, 373],
  [1, 393],
  [2, 404],
  [42, 337],
  [1729, 388],
])('Given_Seed%s_When_FightingWithControlledPressure_Then_LandsAfter%sSteps', (seed, duration) => {
  // Given
  const initial = hook(seed);
  // When
  const result = playFight(initial, true);
  // Then
  expect({
    duration: result.duration,
    phase: result.state.attempt.phase,
    catches: result.state.catches,
  }).toEqual({ duration, phase: 'caught', catches: [{ id: 1, encounter: 'large-common' }] });
});

test('Given_CastAndReelCommands_When_ReplayingInDifferentBatches_Then_SameFightStateAndEvents', () => {
  // Given
  const initial = hook();
  const commands: FishingCommand[] = [
    { type: 'reel', held: true },
    ...steps(119),
    { type: 'reel', held: false },
    { type: 'steer', direction: 1 },
    ...steps(80),
  ];
  // When
  const together = replayFishing(initial, commands);
  const divided = commands.reduce(
    (previous, command) => {
      const next = replayFishing(previous.state, [command]);
      return {
        state: next.state,
        events: [...previous.events, ...next.events],
        inputs: [...previous.inputs, ...next.inputs],
      };
    },
    replayFishing(initial, []),
  );
  // Then
  expect(together).toEqual(divided);
});

test('Given_BrokenLine_When_StartingAnotherCast_Then_NewFightStartsWithFreshControlsAndIdentity', () => {
  // Given
  const initial = hook();
  const broken = replayFishing(initial, [
    { type: 'steer', direction: -1 },
    { type: 'reel', held: true },
    ...steps(144),
  ]).state;
  // When
  const waiting = replayFishing(broken, [
    { type: 'reel', held: true },
    { type: 'start-cast' },
    { type: 'release' },
  ]).state;
  if (waiting.attempt.phase !== 'waiting') throw new Error('Expected second cast');
  const second = replayFishing(waiting, [
    ...steps(waiting.attempt.biteAt - waiting.clock.tick),
    { type: 'strike' },
  ]).state;
  // Then
  expect({ attempt: second.attempt, catches: second.catches }).toEqual({
    attempt: {
      phase: 'fighting',
      cast: { id: 2, direction: 0, distance: 0, releasedAt: 744 },
      hookedAt: 1793,
      fight: {
        distance: 1000,
        tension: 40,
        stamina: 260,
        slackSteps: 0,
        running: false,
        direction: 1,
        remainingSteps: 113,
        reeling: false,
        steering: 0,
      },
    },
    catches: [],
  });
});

// Arrange only a single-step boundary here, separately from the acceptance replays.
const boundary: Fight = {
  distance: 20,
  tension: 98,
  stamina: 0,
  slackSteps: 0,
  running: true,
  direction: 1,
  remainingSteps: 1,
  reeling: true,
  steering: -1,
};

test('Given_LandingDistanceAndEmptyStamina_When_LineBreaksOnSameStep_Then_LossTakesPriority', () => {
  // Given
  const ready = boundary;
  // When
  const result = advanceFight(ready, 10);
  // Then
  expect(result).toEqual({
    fight: { ...ready, distance: 16, tension: 100, remainingSteps: 0 },
    randomState: 10,
    outcome: 'line-break',
    changedMovement: false,
  });
});

test('Given_LandingDistanceAndEmptyStamina_When_SlackLimitReached_Then_EscapeTakesPriority', () => {
  // Given
  const ready = { ...boundary, distance: 18, tension: 1, reeling: false, slackSteps: 119 };
  // When
  const result = advanceFight(ready, 10);
  // Then
  expect(result).toEqual({
    fight: { ...ready, distance: 19, tension: 0, slackSteps: 120, remainingSteps: 0 },
    randomState: 10,
    outcome: 'escape',
    changedMovement: false,
  });
});

test('Given_EscapedFish_When_SteeringAndReelingBeforeStartingAgain_Then_FreshCastIsUnaffected', () => {
  // Given
  const escaped = replayFishing(hook(), steps(154)).state;
  // When
  const result = replayFishing(escaped, [
    { type: 'steer', direction: -1 },
    { type: 'reel', held: true },
    { type: 'start-cast' },
  ]);
  // Then
  expect({
    attempt: result.state.attempt,
    catches: result.state.catches,
    nextCastId: result.state.nextCastId,
  }).toEqual({ attempt: { phase: 'casting', startedAt: 754 }, catches: [], nextCastId: 2 });
});
