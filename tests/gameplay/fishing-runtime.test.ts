import { expect, test } from 'vitest';
import { createFishingRuntime } from '../../src/gameplay/runtime';
import { createPlayerSession, replayPlayerSession } from '../../src/sim/player-session';

function scheduler() {
  let nextId = 0;
  let now = 0;
  const callbacks = new Map<number, (timestamp: number) => void>();
  return {
    request(callback: (timestamp: number) => void) {
      const id = ++nextId;
      callbacks.set(id, callback);
      return id;
    },
    cancel(id: number) {
      callbacks.delete(id);
    },
    now: () => now,
    setTime(timestamp: number) {
      now = timestamp;
    },
    frame(timestamp: number) {
      now = timestamp;
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const callback of pending) callback(timestamp);
    },
    count: () => callbacks.size,
  };
}

test.each([30, 60, 90, 120])(
  'Given_%sFramesPerSecond_When_OneActiveSecondPasses_Then_SimulationAdvancesExactly60Steps',
  (rate) => {
    // Given
    const clock = scheduler();
    const runtime = createFishingRuntime(createPlayerSession(0), clock, () => {});
    runtime.resume();
    runtime.command({ type: 'start-cast' });
    // When
    clock.frame(0);
    for (let index = 1; index <= rate; index++) clock.frame((1000 * index) / rate);
    runtime.command({ type: 'release' });
    // Then
    expect({
      tick: runtime.session().fishing.clock.tick,
      attempt: runtime.session().fishing.attempt,
      pending: clock.count(),
    }).toEqual({
      tick: 60,
      attempt: {
        phase: 'waiting',
        cast: { id: 1, direction: 0, distance: 1, releasedAt: 60 },
        biteAt: 572,
      },
      pending: 1,
    });
  },
);

test('Given_AFractionalActiveStep_When_PausingAndResumingAfterALongGap_Then_TheRemainderPersistsWithoutWallTimeAdvance', () => {
  // Given
  const clock = scheduler();
  const runtime = createFishingRuntime(createPlayerSession(0), clock, () => {});
  runtime.resume();
  clock.frame(0);
  clock.frame(10);
  runtime.pause();
  // When
  clock.frame(20000);
  clock.setTime(30000);
  runtime.resume();
  clock.frame(30000);
  clock.frame(30007);
  // Then
  expect({ clock: runtime.session().fishing.clock, pending: clock.count() }).toEqual({
    clock: { tick: 1, paused: false },
    pending: 1,
  });
});

test('Given_AStalledActiveBrowser_When_TheNextFrameArrives_Then_CatchUpIsBounded', () => {
  // Given
  const clock = scheduler();
  const runtime = createFishingRuntime(createPlayerSession(0), clock, () => {});
  clock.setTime(100);
  runtime.resume();
  clock.frame(100);
  // When
  clock.frame(10100);
  // Then
  expect(runtime.session().fishing.clock).toEqual({ tick: 15, paused: false });
});

test('Given_APausedNearExpiryBite_When_ThereAreInactiveCommandsAndThenAValidStrike_Then_OneCatchLandsAtTheRemainingTick', () => {
  // Given
  const clock = scheduler();
  const bite = replayPlayerSession(createPlayerSession(0), [
    { type: 'start-cast' },
    { type: 'release' },
    ...Array.from({ length: 631 }, () => ({ type: 'step' as const })),
    { type: 'pause' },
  ]).session;
  const runtime = createFishingRuntime(bite, clock, () => {});
  // When
  runtime.command({ type: 'strike' });
  runtime.command({ type: 'step' });
  clock.frame(100000);
  clock.setTime(200000);
  runtime.resume();
  clock.frame(200000);
  runtime.command({ type: 'strike' });
  runtime.command({ type: 'strike' });
  runtime.pause();
  // Then
  expect({
    clock: runtime.session().fishing.clock,
    journal: runtime.session().journal,
    pending: clock.count(),
  }).toEqual({
    clock: { tick: 631, paused: true },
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
    pending: 0,
  });
});

test('Given_AnActiveRuntime_When_RepeatedResumeAndPauseAreRequested_Then_OnlyOneLoopAndOneLifecycleChangePerTransitionOccur', () => {
  // Given
  const clock = scheduler();
  const paused: boolean[] = [];
  const runtime = createFishingRuntime(createPlayerSession(0), clock, (update) => {
    paused.push(update.session.fishing.clock.paused);
  });
  // When
  runtime.resume();
  runtime.resume();
  runtime.pause();
  runtime.pause();
  runtime.resume();
  // Then
  expect({ paused, pending: clock.count() }).toEqual({ paused: [false, true, false], pending: 1 });
});

test('Given_AResumeListenerThatImmediatelyPauses_When_Resuming_Then_NoFramesRemainScheduled', () => {
  // Given
  const clock = scheduler();
  const runtime = createFishingRuntime(createPlayerSession(0), clock, (update) => {
    if (!update.session.fishing.clock.paused) runtime.pause();
  });
  // When
  runtime.resume();
  clock.frame(10000);
  // Then
  expect({ clock: runtime.session().fishing.clock, pending: clock.count() }).toEqual({
    clock: { tick: 0, paused: true },
    pending: 0,
  });
});

test.each([
  { rate: 30, strikeAt: 10, phase: 'caught', tick: 631, catchCount: 1 },
  { rate: 60, strikeAt: 10, phase: 'caught', tick: 631, catchCount: 1 },
  { rate: 30, strikeAt: 25, phase: 'missed', tick: 632, catchCount: 0 },
  { rate: 60, strikeAt: 25, phase: 'missed', tick: 632, catchCount: 0 },
])(
  'Given_A_BiteNearExpiryAt$rate Hz_When_StrikingAt$strikeAt ms_Then_TheStrikeUsesActiveTime',
  ({ rate, strikeAt, phase, tick, catchCount }) => {
    // Given
    const clock = scheduler();
    const bite = replayPlayerSession(createPlayerSession(0), [
      { type: 'start-cast' },
      { type: 'release' },
      ...Array.from({ length: 631 }, () => ({ type: 'step' as const })),
      { type: 'pause' },
    ]).session;
    const runtime = createFishingRuntime(bite, clock, () => {});
    runtime.resume();
    clock.frame(0);
    // When
    for (let time = 1000 / rate; time <= strikeAt; time += 1000 / rate) clock.frame(time);
    clock.setTime(strikeAt);
    runtime.command({ type: 'strike' });
    // Then
    expect({
      phase: runtime.session().fishing.attempt.phase,
      tick: runtime.session().fishing.clock.tick,
      catchCount: runtime.session().journal.length,
    }).toEqual({ phase, tick, catchCount });
  },
);

test.each([30, 60])(
  'Given_%sFramesPerSecond_When_ReleasingBetweenFrames_Then_TheCastChargeReflectsActiveTime',
  (rate) => {
    // Given
    const clock = scheduler();
    const runtime = createFishingRuntime(createPlayerSession(0), clock, () => {});
    runtime.resume();
    runtime.command({ type: 'start-cast' });
    clock.frame(0);
    // When
    for (let time = 1000 / rate; time <= 25; time += 1000 / rate) clock.frame(time);
    clock.setTime(25);
    runtime.command({ type: 'release' });
    // Then
    expect(runtime.session().fishing.attempt).toEqual({
      phase: 'waiting',
      cast: { id: 1, direction: 0, distance: 1 / 60, releasedAt: 1 },
      biteAt: 513,
    });
  },
);

test('Given_AnActiveRuntimeBeforeItsFirstFrame_When_PausingAt25Ms_Then_OnlyActiveTimeIsConsumed', () => {
  // Given
  const clock = scheduler();
  const runtime = createFishingRuntime(createPlayerSession(0), clock, () => {});
  runtime.resume();
  // When
  clock.setTime(25);
  runtime.pause();
  clock.setTime(10000);
  runtime.resume();
  clock.frame(10000);
  // Then
  expect({ clock: runtime.session().fishing.clock, pending: clock.count() }).toEqual({
    clock: { tick: 1, paused: false },
    pending: 1,
  });
});
