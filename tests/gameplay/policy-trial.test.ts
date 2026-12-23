import { expect, test } from 'vitest';
import { advance } from '../../src/sim/clock';

test('Given_ActiveClock_When_SteppingOnce_Then_TickAdvances', () => {
  // Given
  const clock = { tick: 10, paused: false };
  // When
  const result = advance(clock, 'step');
  // Then
  expect(result).toEqual({ tick: 11, paused: false });
});
