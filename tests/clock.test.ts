// Disposable audit: foundation tests remain protected.
import { expect, test } from 'vitest';
import * as fc from 'fast-check';
import { advance, type Command } from '../src/sim/clock';
import { parseSave } from '../src/save';

test('Given_InterruptedSession_When_ReplayingCommands_Then_OnlyActiveStepsCount', () => {
  // Given
  const initial = { tick: 4, paused: false };
  const commands: Command[] = ['step', 'pause', 'step', 'step', 'resume', 'step'];
  // When
  const result = commands.reduce(advance, initial);
  // Then
  expect(result).toEqual({ tick: 6, paused: false });
});

test('Given_PausedClock_When_SavingAndRestoring_Then_NoTimeElapses', async () => {
  // Given
  const startingTick = fc.integer({ min: 0, max: 1000000 });
  const stepsAway = fc.integer({ min: 1, max: 100 });
  // When
  const replay = fc.property(startingTick, stepsAway, (tick, steps) => {
    let clock = advance({ tick, paused: false }, 'pause');
    for (let i = 0; i < steps; i++) clock = advance(clock, 'step');
    const restored = parseSave(JSON.parse(JSON.stringify({ version: 1, clock })));
    return restored.clock.tick === tick && restored.clock.paused;
  });
  // Then
  await expect(fc.assert(replay, { seed: 1234 })).resolves.toBeUndefined();
});

test.each([
  ['NegativeTime', { version: 1, clock: { paused: false, tick: -1 } }],
  ['UnknownVersion', { version: 2, clock: { paused: true, tick: 12 } }],
  ['PartialData', { version: 1, clock: { tick: 10 } }],
])('Given_%s_When_ReadingSave_Then_RejectsImport', (_, input) => {
  // Given
  const invalidSave = input;
  // When
  const read = () => parseSave(invalidSave);
  // Then
  expect(read).toThrow();
});
