import { expect, test } from 'vitest';
import { createActiveLoop } from '../../src/environment/active-loop';
import { daylightAt, fixedPreviewTime } from '../../src/environment/day';

function scheduler() {
  let next = 0;
  const callbacks = new Map<number, (timestamp: number) => void>();
  const renders: { seconds: number; frameMs: number }[] = [];
  const loop = createActiveLoop(
    {
      request(callback) {
        callbacks.set(++next, callback);
        return next;
      },
      cancel(id) {
        callbacks.delete(id);
      },
    },
    (seconds, frameMs) => renders.push({ seconds, frameMs }),
  );
  function tick(timestamp: number) {
    const current = [...callbacks.values()];
    callbacks.clear();
    for (const callback of current) callback(timestamp);
  }
  return { loop, callbacks, renders, tick };
}

test('Given_ActiveEnvironment_When_ResumingMoreThanOnce_Then_OnlyOneFrameIsScheduled', () => {
  // Given
  const { loop, callbacks, tick } = scheduler();
  loop.resume();
  // When
  loop.resume();
  tick(100);
  loop.resume();
  // Then
  expect(callbacks.size).toBe(1);
});

test('Given_RenderedFrames_When_HiddenForTenMinutes_Then_ActiveTimeExcludesTheInterruption', () => {
  // Given
  const { loop, tick, renders } = scheduler();
  loop.resume();
  tick(10_000);
  tick(10_250);
  // When
  loop.pause();
  tick(610_250);
  loop.resume();
  tick(610_300);
  tick(610_350);
  // Then
  expect(renders).toEqual([
    { seconds: 0, frameMs: 0 },
    { seconds: 0.25, frameMs: 250 },
    { seconds: 0.25, frameMs: 0 },
    { seconds: 0.3, frameMs: 50 },
  ]);
});

test('Given_CancelledFrame_When_AStaleCallbackFiresAfterResume_Then_NoDuplicateLoopIsCreated', () => {
  // Given
  const { loop, callbacks, renders } = scheduler();
  loop.resume();
  const stale = [...callbacks.values()][0]!;
  loop.pause();
  loop.resume();
  // When
  stale(1000);
  // Then
  expect({ pending: callbacks.size, renders }).toEqual({ pending: 1, renders: [] });
});

test('Given_PausedEnvironment_When_RedrawingAfterResize_Then_ActiveTimeDoesNotAdvance', () => {
  // Given
  const { loop, tick, renders } = scheduler();
  loop.resume();
  tick(100);
  tick(220);
  loop.pause();
  // When
  loop.renderNow();
  // Then
  expect(renders.at(-1)).toEqual({ seconds: 0.12, frameMs: 0 });
});

test('Given_OneHourDay_When_InspectingTheFourReferenceTimes_Then_PhasesAndWrapMatch', () => {
  // Given
  const times = [0, 900, 1800, 2700, 3600];
  // When
  const states = times.map((time) => daylightAt(time));
  // Then
  expect(states).toEqual([
    { second: 0, from: 'dawn', to: 'day', blend: 0 },
    { second: 900, from: 'day', to: 'dusk', blend: 0 },
    { second: 1800, from: 'dusk', to: 'night', blend: 0 },
    { second: 2700, from: 'night', to: 'dawn', blend: 0 },
    { second: 0, from: 'dawn', to: 'day', blend: 0 },
  ]);
});

test('Given_PhaseTransition_When_SamplingIntermediateAndBoundaryTimes_Then_BlendIsContinuous', () => {
  // Given
  const times = [225, 450, 675, 899.9, 900];
  // When
  const blends = times.map((time) => daylightAt(time).blend);
  // Then
  expect(blends.map((blend) => Number(blend.toFixed(4)))).toEqual([0.1563, 0.5, 0.8438, 1, 0]);
});

test('Given_PreviewQuery_When_ValidatingTheFixedInstant_Then_OnlyBoundedFiniteValuesAreAccepted', () => {
  // Given
  const queries = [
    '',
    '?previewTime=',
    '?previewTime=900',
    '?previewTime=3600',
    '?previewTime=-1',
    '?previewTime=Infinity',
    '?previewTime=3601',
  ];
  // When
  const actual = queries.map(fixedPreviewTime);
  // Then
  expect(actual).toEqual([undefined, undefined, 900, 3600, undefined, undefined, undefined]);
});
