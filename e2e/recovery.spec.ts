import { expect, test } from '@playwright/test';

const area = 'http://127.0.0.1:4187/fishing-game/';

test.beforeEach(async ({ page }) => {
  await page.goto(area);
  await page.getByText('Ready').waitFor();
});

test('Given_GoodSlot_When_AbortingWrite_Then_PreviousSaveSurvives', async ({ page }) => {
  // Given
  const saved = { version: 1, clock: { tick: 14, paused: true } };
  await page.evaluate((data) => window.fixture.save('one', data), saved);
  // When
  const result = await page.evaluate(async () => {
    const next = { version: 1, clock: { tick: 42, paused: false } };
    const error = await window.fixture.save('one', next, true).catch((e: Error) => e.message);
    return { error, slot: await window.fixture.read('one') };
  });
  // Then
  expect(result).toEqual({ error: 'Write aborted', slot: saved });
});

test('Given_TwoSlots_When_RestoringBackup_Then_OnlyFirstSlotReverts', async ({ page }) => {
  // Given
  const first = { version: 1, clock: { tick: 15, paused: true } };
  const second = { version: 1, clock: { tick: 21, paused: false } };
  await page.evaluate(
    async ({ first, second }) => {
      await window.fixture.save('one', first);
      await window.fixture.save('two', second);
      await window.fixture.save('one', second);
    },
    { first, second },
  );
  // When
  const slots = await page.evaluate(async () => {
    const backup = await window.fixture.read('one-backup');
    await window.fixture.save('one', backup);
    return Promise.all([window.fixture.read('one'), window.fixture.read('two')]);
  });
  // Then
  expect(slots).toEqual([first, second]);
});

test('Given_CachedArea_When_UpdateIsIncomplete_Then_OldAreaRestartsOffline', async ({
  page,
  context,
}) => {
  // Given
  await page.evaluate(() => window.fixture.install('one'));
  // When
  const state = await page.evaluate(() => window.fixture.install('incomplete'));
  await context.setOffline(true);
  await page.reload();
  await page.getByText('Ready').waitFor();
  const active = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL);
  // Then
  expect({ state, active }).toEqual({
    state: 'redundant',
    active: area + 'worker.js?revision=one',
  });
});

test('Given_OfflineArea_When_RequestingMissingArea_Then_PlayerGetsAnExplanation', async ({
  page,
  context,
}) => {
  // Given
  await page.evaluate(() => window.fixture.install('one'));
  await context.setOffline(true);
  // When
  const message = await page.evaluate(async () => (await fetch('./other-area')).text());
  // Then
  expect(message).toBe('Area not downloaded');
});

test('Given_SavedSlot_When_RestartingUpdatedAreaOffline_Then_ProgressSurvives', async ({
  page,
  context,
}) => {
  // Given
  const saved = { version: 1, clock: { tick: 31, paused: true } };
  await page.evaluate(() => window.fixture.install('one'));
  await page.evaluate((data) => window.fixture.save('one', data), saved);
  // When
  await page.evaluate(() => window.fixture.install('two'));
  await context.setOffline(true);
  const reopened = await context.newPage();
  await page.close();
  await reopened.goto(area);
  await reopened.getByText('Ready').waitFor();
  const result = await reopened.evaluate(async () => ({
    active: navigator.serviceWorker.controller?.scriptURL,
    slot: await window.fixture.read('one'),
  }));
  // Then
  expect(result).toEqual({ active: area + 'worker.js?revision=two', slot: saved });
});

test('Given_LegacyExport_When_Importing_Then_TickAndPauseArePreserved', async ({ page }) => {
  // Given
  const json = JSON.stringify({ version: 0, tick: 18, paused: true });
  // When
  const migrated = await page.evaluate(async (data) => {
    await window.fixture.importFile('one', data);
    return window.fixture.read('one');
  }, json);
  // Then
  expect(migrated).toEqual({ version: 1, clock: { tick: 18, paused: true } });
});

for (const [reason, file] of [
  ['Truncated', '{"version":1,'],
  ['MissingPause', '{"version":1,"clock":{"tick":1}}'],
  ['NegativeTick', '{"version":1,"clock":{"tick":-1,"paused":false}}'],
  ['FutureVersion', '{"version":2,"clock":{"tick":1,"paused":false}}'],
] as const) {
  test(`Given_${reason}_When_Importing_Then_ExistingSlotSurvives`, async ({ page }) => {
    // Given
    const existing = { version: 1, clock: { tick: 50, paused: false } };
    await page.evaluate((save) => window.fixture.save('one', save), existing);
    // When
    const result = await page.evaluate(async (json) => {
      const rejected = await window.fixture.importFile('one', json).then(
        () => false,
        () => true,
      );
      return { rejected, slot: await window.fixture.read('one') };
    }, file);
    // Then
    expect(result).toEqual({ rejected: true, slot: existing });
  });
}

test('Given_CurrentExport_When_ImportingIntoAnotherSlot_Then_ProgressMatches', async ({ page }) => {
  // Given
  const original = { version: 1, clock: { tick: 33, paused: true } };
  await page.evaluate((data) => window.fixture.save('one', data), original);
  // When
  const restored = await page.evaluate(async () => {
    const json = await window.fixture.exportFile('one');
    await window.fixture.importFile('two', json);
    return window.fixture.read('two');
  });
  // Then
  expect(restored).toEqual(original);
});

test('Given_InterruptedRead_When_OpeningSlot_Then_BackupLoadsWithoutOverwriting', async ({
  page,
}) => {
  // Given
  const backup = { version: 1, clock: { tick: 33, paused: true } };
  const latest = { version: 1, clock: { tick: 38, paused: false } };
  await page.evaluate(
    async ({ backup, latest }) => {
      await window.fixture.save('one', backup);
      await window.fixture.save('one', latest);
    },
    { backup, latest },
  );
  // When
  const result = await page.evaluate(async () => ({
    recovered: await window.fixture.load('one', true),
    current: await window.fixture.read('one'),
  }));
  // Then
  expect(result).toEqual({ recovered: { source: 'backup', save: backup }, current: latest });
});
