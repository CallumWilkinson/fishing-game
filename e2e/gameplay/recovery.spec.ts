import { expect, test } from '@playwright/test';
import type { FishingCommand } from '../../src/sim/fishing';

const area = 'http://127.0.0.1:4187/fishing-game/';
const seed = 2083511908;

function steps(count: number): FishingCommand[] {
  return Array.from({ length: count }, () => ({ type: 'step' }));
}

const cast: FishingCommand[] = [{ type: 'start-cast' }, { type: 'release' }];
const strike: FishingCommand = { type: 'strike' };
const resume: FishingCommand = { type: 'resume' };

const beforeRun: FishingCommand[] = [
  ...cast,
  ...steps(600),
  strike,
  { type: 'reel', held: true },
  { type: 'steer', direction: 1 },
  ...steps(118),
];

const finishFight: FishingCommand[] = [
  ...steps(1),
  { type: 'reel', held: false },
  { type: 'steer', direction: 1 },
  ...steps(80),
  { type: 'reel', held: true },
  { type: 'steer', direction: -1 },
  ...steps(109),
  { type: 'reel', held: false },
  { type: 'steer', direction: -1 },
  ...steps(83),
  { type: 'reel', held: true },
  ...steps(13),
];

const catchEvent = { type: 'catch', tick: 1004, catch: { id: 1, encounter: 'large-common' } };

test.beforeEach(async ({ page }) => {
  await page.goto(area);
  await page.getByText('Ready', { exact: true }).waitFor();
});

test('Given_PausedBite_When_ReloadingAfterItsWindow_Then_LastValidStrikeLands', async ({
  page,
}) => {
  // Given
  await page.clock.install();
  const initial = await page.evaluate(
    ({ seed, commands }) => {
      window.fishingFixture.start(seed, 'small');
      return window.fishingFixture.dispatch(commands).state;
    },
    { seed, commands: [...cast, ...steps(719)] },
  );
  // When
  await page.evaluate(
    async (commands) => {
      window.fishingFixture.dispatch(commands);
      await window.fishingFixture.save();
    },
    [{ type: 'pause' }, strike, ...steps(1500)] as FishingCommand[],
  );
  await page.clock.fastForward(10_000);
  await page.reload();
  await page.getByText('Ready', { exact: true }).waitFor();
  const result = await page.evaluate(
    async (commands) => ({
      restored: await window.fishingFixture.load(),
      landed: window.fishingFixture.dispatch(commands),
    }),
    [resume, resume, strike],
  );
  // Then
  expect({
    restored: result.restored,
    caught: result.landed.state.catches,
    events: result.landed.events,
  }).toEqual({
    restored: { ...initial, clock: { tick: 719, paused: true } },
    caught: [{ id: 1, encounter: 'small' }],
    events: [{ type: 'catch', tick: 719, catch: { id: 1, encounter: 'small' } }],
  });
});

test('Given_PausedFight_When_ReloadingBeforeDirectionChange_Then_ExactlyTheSameFishIsLanded', async ({
  page,
}) => {
  // Given
  const expected = await page.evaluate(
    ({ seed, commands, finish }) => {
      window.fishingFixture.start(seed, 'large-common');
      const before = window.fishingFixture.dispatch(commands).state;
      const uninterrupted = window.fishingFixture.dispatch(finish);
      window.fishingFixture.start(seed, 'large-common');
      window.fishingFixture.dispatch(commands);
      return { before, uninterrupted };
    },
    { seed, commands: beforeRun, finish: finishFight },
  );
  // When
  await page.evaluate(
    async (commands) => {
      window.fishingFixture.dispatch(commands);
      await window.fishingFixture.save();
    },
    [{ type: 'pause' }, ...steps(1500)] as FishingCommand[],
  );
  await page.reload();
  await page.getByText('Ready', { exact: true }).waitFor();
  const result = await page.evaluate(
    async (commands) => ({
      restored: await window.fishingFixture.load(),
      resumed: window.fishingFixture.dispatch(commands),
    }),
    [resume, resume, ...finishFight],
  );
  // Then
  expect({
    restored: result.restored,
    state: result.resumed.state,
    events: result.resumed.events,
    lastEvent: result.resumed.events.at(-1),
  }).toEqual({
    restored: { ...expected.before, clock: { tick: 718, paused: true } },
    state: expected.uninterrupted.state,
    events: expected.uninterrupted.events,
    lastEvent: catchEvent,
  });
});

test('Given_HookedFish_When_RealWebGLContextIsLostAndRestored_Then_RenderingAndFightRecover', async ({
  page,
}) => {
  // Given
  const initial = await page.evaluate(
    ({ seed, commands }) => {
      window.fishingFixture.start(seed, 'large-common');
      const state = window.fishingFixture.dispatch(commands).state;
      window.fishingFixture.enableGraphics();
      return state;
    },
    { seed, commands: beforeRun },
  );
  await page.getByText('Fishing graphics ready').waitFor();
  const canvas = page.locator('canvas');
  const before = await canvas.screenshot();
  const extension = await canvas.evaluateHandle((element) => {
    const control = (element as HTMLCanvasElement)
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context');
    if (!control) throw new Error('WebGL recovery test unavailable');
    return control;
  });
  // When
  await extension.evaluate((control) => control.loseContext());
  await page.getByText('Fishing graphics lost').waitFor();
  const paused = await page.evaluate(
    async (commands) => {
      const state = window.fishingFixture.dispatch(commands).state;
      await window.fishingFixture.save();
      return state;
    },
    [{ type: 'reel', held: false }, ...steps(1500)] as FishingCommand[],
  );
  await extension.evaluate((control) => control.restoreContext());
  await page.getByText('Fishing graphics ready').waitFor();
  const after = await canvas.screenshot();
  const result = await page.evaluate(
    (commands) => window.fishingFixture.dispatch(commands),
    finishFight,
  );
  // Then
  expect({
    paused,
    samePixels: after.equals(before),
    outcomes: result.events.filter((event) => event.type === 'catch'),
    caught: result.state.catches,
  }).toEqual({
    paused: { ...initial, clock: { tick: 718, paused: true } },
    samePixels: true,
    outcomes: [catchEvent],
    caught: [{ id: 1, encounter: 'large-common' }],
  });
});

test('Given_SavedFight_When_ImportingInvalidCheckpoint_Then_PreviousAttemptSurvives', async ({
  page,
}) => {
  // Given
  const original = await page.evaluate(
    async ({ seed, commands }) => {
      window.fishingFixture.start(seed, 'large-common');
      const result = window.fishingFixture.dispatch(commands);
      await window.fishingFixture.save();
      return result.state;
    },
    { seed, commands: beforeRun },
  );
  // When
  const result = await page.evaluate(async () => {
    const rejected = await window.fishingFixture
      .importCheckpoint({ version: 1, state: { clock: { tick: 1 } } })
      .then(
        () => false,
        () => true,
      );
    return { rejected, restored: await window.fishingFixture.load() };
  });
  // Then
  expect(result).toEqual({ rejected: true, restored: original });
});

test('Given_SavedFight_When_AbortingNewCheckpointWrite_Then_PreviousAttemptSurvives', async ({
  page,
}) => {
  // Given
  const original = await page.evaluate(
    async ({ seed, commands }) => {
      window.fishingFixture.start(seed, 'large-common');
      const result = window.fishingFixture.dispatch(commands);
      await window.fishingFixture.save();
      return result.state;
    },
    { seed, commands: beforeRun },
  );
  // When
  const result = await page.evaluate(async (commands) => {
    window.fishingFixture.dispatch(commands);
    const error = await window.fishingFixture.save(true).catch((e: Error) => e.message);
    return { error, restored: await window.fishingFixture.load() };
  }, finishFight);
  // Then
  expect(result).toEqual({ error: 'Write aborted', restored: original });
});

test('Given_SavedCatch_When_ReloadingAndResumingTwice_Then_NextCatchHasDistinctReward', async ({
  page,
}) => {
  // Given
  const first = await page.evaluate(
    async ({ seed, commands }) => {
      window.fishingFixture.start(seed, 'small');
      const result = window.fishingFixture.dispatch(commands);
      window.fishingFixture.dispatch([{ type: 'pause' }]);
      await window.fishingFixture.save();
      return result;
    },
    { seed, commands: [...cast, ...steps(600), strike] },
  );
  // When
  await page.reload();
  await page.getByText('Ready', { exact: true }).waitFor();
  const result = await page.evaluate(
    async (commands) => {
      await window.fishingFixture.load();
      return window.fishingFixture.dispatch(commands);
    },
    [resume, resume, strike, ...cast, ...steps(386), strike],
  );
  const rewards = [...first.events, ...result.events]
    .filter((event) => event.type === 'catch')
    .map((event) => event.catch.id);
  // Then
  expect({ rewards, ledger: result.state.catches, tick: result.state.clock.tick }).toEqual({
    rewards: [1, 2],
    ledger: [
      { id: 1, encounter: 'small' },
      { id: 2, encounter: 'small' },
    ],
    tick: 986,
  });
});
