import { expect, test } from 'vitest';
import * as fc from 'fast-check';
import { apply, encounter, type Action } from './session-fixture';

test('Given_RecordedBite_When_ReloadingMidFight_Then_OnlyActiveTimeAdvances', () => {
  // Given
  const seed = 417;
  const commands: Action[] = [
    'step',
    'pause',
    'step',
    'reload',
    'resume',
    'hook',
    'step',
    'pause',
    'step',
    'reload',
    'resume',
    'step',
  ];
  // When
  const result = commands.reduce(apply, encounter(seed));
  // Then
  expect(result).toEqual({
    clock: { tick: 3, paused: false },
    phase: 'fight',
    remaining: 4,
    fish: 17,
    tension: 2,
    stamina: 18,
    coins: 10,
    journal: [],
  });
});

test('Given_LandedFish_When_ResumingAndLandingAgain_Then_TheRewardIsUnique', () => {
  // Given
  const commands: Action[] = ['hook', 'land', 'pause', 'reload', 'resume', 'resume', 'land'];
  // When
  const { coins, journal } = commands.reduce(apply, encounter(417));
  // Then
  expect({ coins, journal }).toEqual({ coins: 17, journal: [17] });
});

test('Given_InterruptedEncounters_When_ReplayingActions_Then_ProgressRemainsConsistent', async () => {
  // Given
  const actions = fc.array(
    fc.constantFrom<Action>('step', 'pause', 'resume', 'reload', 'land', 'release', 'hook'),
    { maxLength: 60 },
  );
  // When
  const property = fc.property(actions, (sequence) => {
    // Start in a fight and always exercise a completed catch, even after shrinking.
    const commands: Action[] = ['hook', ...sequence, 'resume', 'land', 'reload', 'resume'];
    let session = encounter(417);
    let paused = false;
    let landed = false;
    for (const command of commands) {
      if (command === 'pause') paused = true;
      if (command === 'resume') paused = false;
      if (command === 'land' && !paused) landed = true;
      session = apply(session, command);
      if (session.tension < 0 || session.clock.paused !== paused) return false;
      if (session.phase !== (landed ? 'landed' : 'fight')) return false;
      if (session.coins !== (landed ? 17 : 10)) return false;
      if (session.journal.length !== Number(landed) || (landed && session.journal[0] !== 17))
        return false;
    }
    return true;
  });
  // Then
  await expect(fc.assert(property, { seed: 1492, numRuns: 500 })).resolves.toBeUndefined();
});
