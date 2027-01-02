import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { createPlayerCheckpoint } from '../../src/player-checkpoint';

type Checkpoint = ReturnType<typeof createPlayerCheckpoint>;
type Slot = { revision: number; current: Checkpoint; backup: Checkpoint };

async function openGame(page: Page, seed = 0) {
  await page.addInitScript((initialSeed) => {
    const original = crypto.getRandomValues.bind(crypto);
    Object.defineProperty(crypto, 'getRandomValues', {
      value: (array: ArrayBufferView<ArrayBuffer>) => {
        if (array instanceof Uint32Array && array.length === 1) {
          array[0] = initialSeed;
          return array;
        }
        return original(array);
      },
    });
  }, seed);
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'));
  await page.goto('./?previewTime=900');
  await page.getByText('Scene ready').waitFor();
  await durable(page);
}

async function durable(page: Page) {
  await page
    .locator('#save-status')
    .getByText('Last checkpoint saved on this device.', { exact: false })
    .waitFor();
}

async function activeTime(page: Page, milliseconds: number) {
  for (let elapsed = 0; elapsed < milliseconds; elapsed += 250) {
    await page.clock.fastForward(Math.min(250, milliseconds - elapsed));
  }
}

async function cast(page: Page) {
  const button = page.getByRole('button', { name: 'Hold to cast' });
  await button.focus();
  await page.keyboard.down('Space');
  await activeTime(page, 1000);
  await page.keyboard.up('Space');
  await page.getByText('Waiting for a bite').waitFor();
  await durable(page);
}

async function strike(page: Page) {
  await page.getByRole('button', { name: 'Strike the bite' }).press('Enter');
}

async function catchRoach(page: Page) {
  await cast(page);
  await activeTime(page, 9000);
  await strike(page);
  await page.getByText('Catch landed').waitFor();
  await durable(page);
}

async function hide(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await durable(page);
}

async function readSlot(page: Page): Promise<Slot> {
  return page.evaluate(
    () =>
      new Promise<Slot>((resolve, reject) => {
        const request = indexedDB.open('greenwood-player', 1);
        request.onerror = () => reject(new Error('Failed to open test database'));
        request.onsuccess = () => {
          const database = request.result;
          const tx = database.transaction('sessions', 'readonly');
          const get = tx.objectStore('sessions').get('player');
          tx.onabort = () => {
            database.close();
            reject(new Error('Read aborted'));
          };
          tx.oncomplete = () => {
            database.close();
            resolve(get.result as Slot);
          };
        };
      }),
  );
}

async function replaceSlot(
  page: Page,
  slot: { revision: number; current: unknown; backup: unknown },
) {
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('greenwood-player', 1);
        request.onerror = () => reject(new Error('Failed to open test database'));
        request.onsuccess = () => {
          const database = request.result;
          const tx = database.transaction('sessions', 'readwrite');
          tx.objectStore('sessions').put(value, 'player');
          tx.onabort = () => {
            database.close();
            reject(new Error('Write aborted'));
          };
          tx.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
    slot,
  );
}

test('Given_AFreshCatch_When_ImmediatelyReloading_Then_OneRecordAndItsMeasurementsSurvive', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await cast(page);
  await activeTime(page, 9000);
  // When
  await strike(page);
  await page.reload();
  await page.getByText('Catch landed').waitFor();
  await durable(page);
  await page.getByRole('button', { name: 'Journal' }).click();
  const records = await page.locator('#journal-records li').allTextContents();
  const stored = await readSlot(page);
  // Then
  expect({
    count: await page.locator('#journal-count').innerText(),
    first: records[0],
    journal: stored.current.session.journal,
  }).toEqual({
    count: '1 fish caught',
    first: 'Roach1 caught · Longest 28.4 cm · Heaviest 0.463 kg',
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
  });
});

test('Given_ANearExpiryBite_When_HiddenAndReloaded_Then_TheSameBiteRemainsCatchable', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await cast(page);
  await activeTime(page, 10517);
  await page.getByRole('button', { name: 'Strike the bite' }).waitFor();
  // When
  await hide(page);
  await page.clock.fastForward(60000);
  await page.reload();
  await page.getByRole('button', { name: 'Strike the bite' }).waitFor();
  await strike(page);
  await durable(page);
  // Then
  expect((await readSlot(page)).current.session.journal).toEqual([
    {
      id: 1,
      speciesId: 'roach',
      name: 'Roach',
      encounter: 'small',
      lengthMm: 284,
      weightGrams: 463,
    },
  ]);
});

test('Given_AnInterruptedLargeFight_When_Reloading_Then_FightMetersAndFishIdentitySurviveWithoutHeldInput', async ({
  page,
}) => {
  // Given
  await openGame(page, 4022418577);
  await cast(page);
  await activeTime(page, 10000);
  await strike(page);
  await page.getByRole('button', { name: 'Hold to reel' }).focus();
  await page.keyboard.down('Space');
  await activeTime(page, 500);
  await hide(page);
  const before = (await readSlot(page)).current.session;
  // When
  await page.clock.fastForward(60000);
  await page.reload();
  await page.getByRole('button', { name: 'Hold to reel' }).waitFor();
  await durable(page);
  const after = (await readSlot(page)).current.session;
  // Then
  expect(after).toEqual({
    ...before,
    fishing: { ...before.fishing, clock: { ...before.fishing.clock, paused: false } },
  });
});

test('Given_ACorruptedCurrentSave_When_Reopening_Then_TheValidBackupIsRestoredAndPreserved', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await catchRoach(page);
  await cast(page);
  await hide(page);
  const before = await readSlot(page);
  await replaceSlot(page, { ...before, current: { version: 999 } });
  // When
  await page.reload();
  await page.getByText('Backup restored.', { exact: false }).first().waitFor();
  await durable(page);
  const after = await readSlot(page);
  // Then
  expect({
    backup: after.backup,
    journal: after.current.session.journal,
    note: await page.locator('#save-status').innerText(),
  }).toEqual({
    backup: before.backup,
    journal: before.backup.session.journal,
    note: 'Backup restored. Last checkpoint saved on this device.',
  });
});

test('Given_TwoInvalidCopies_When_ReopeningAndCasting_Then_ExistingDataIsNotOverwritten', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await hide(page);
  const before = await readSlot(page);
  const corrupt = {
    revision: before.revision,
    current: { version: 999 },
    backup: { version: 999 },
  };
  await replaceSlot(page, corrupt);
  // When
  await page.reload();
  await page.getByText('Save unavailable.', { exact: false }).first().waitFor();
  const button = page.getByRole('button', { name: 'Hold to cast' });
  await button.press('Space');
  // Then
  expect(await readSlot(page)).toEqual(corrupt);
});

test('Given_APreviousDurableBite_When_TheCatchTransactionAborts_Then_ThePlayerSeesFailureAndTheSlotIsUnchanged', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await cast(page);
  await activeTime(page, 9000);
  await durable(page);
  const before = await readSlot(page);
  await page.evaluate(() => {
    const original = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'put')
      ?.value as IDBObjectStore['put'];
    IDBObjectStore.prototype.put = function (value: unknown, key?: IDBValidKey) {
      const result = original.call(this, value, key);
      const slot = value as Slot;
      if (slot.current?.session.fishing.attempt.phase === 'caught') this.transaction.abort();
      return result;
    };
  });
  // When
  await strike(page);
  await page
    .locator('#save-status')
    .getByText('Progress could not be saved. Keep this page open.')
    .waitFor();
  const after = await readSlot(page);
  // Then
  expect(after).toEqual(before);
});

test('Given_AJournalOpenOnTheLake_When_AuditingAndInspectingItsBounds_Then_ItIsAccessibleInTheViewport', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await catchRoach(page);
  // When
  await page.getByRole('button', { name: 'Journal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Catch journal' });
  const bounds = (await dialog.boundingBox())!;
  const viewport = page.viewportSize()!;
  await page.clock.resume();
  const audit = await new AxeBuilder({ page }).analyze();
  // Then
  expect({
    violations: audit.violations.map((entry) => entry.id),
    inside:
      bounds.x >= 0 &&
      bounds.y >= 0 &&
      bounds.x + bounds.width <= viewport.width &&
      bounds.y + bounds.height <= viewport.height,
  }).toEqual({ violations: [], inside: true });
});

test('Given_AStaleTab_When_AnotherTabHasSaved_Then_TheStaleTabCannotOverwriteTheNewerSlot', async ({
  page,
  context,
}) => {
  // Given
  await openGame(page);
  const newer = await context.newPage();
  await openGame(newer);
  const before = await readSlot(newer);
  // When
  await page.getByRole('button', { name: 'Hold to cast' }).press('Space');
  await page
    .locator('#save-status')
    .getByText('Another tab saved newer progress.', { exact: false })
    .waitFor();
  const after = await readSlot(newer);
  await newer.close();
  // Then
  expect(after).toEqual(before);
});

test('Given_TwoDistinctCatches_When_ReopeningTheJournal_Then_BothCatchesAndThePerSpeciesRecordsSurvive', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await catchRoach(page);
  await cast(page);
  await activeTime(page, 9500);
  await strike(page);
  await durable(page);
  // When
  await page.reload();
  await page.getByText('Catch landed').waitFor();
  await durable(page);
  await page.getByRole('button', { name: 'Journal' }).click();
  const stored = await readSlot(page);
  // Then
  expect({
    count: await page.locator('#journal-count').innerText(),
    record: await page.locator('#journal-records li').first().innerText(),
    ids: stored.current.session.journal.map((entry) => entry.id),
  }).toEqual({
    count: '2 fish caught',
    record: 'Roach\n2 caught · Longest 28.4 cm · Heaviest 0.463 kg',
    ids: [1, 2],
  });
});

test('Given_ASavedAimingDirection_When_Reloading_Then_TheVisibleAimControlMatchesTheSave', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await page.locator('#casting-aim').fill('15');
  await hide(page);
  // When
  await page.reload();
  await page.getByText('Scene ready').waitFor();
  // Then
  await expect(page.locator('#casting-aim')).toHaveValue('15');
});

test('Given_SaveLoadingIsDelayed_When_WebGLIsLostBeforeInitialization_Then_FishingWaitsForRestoredGraphics', async ({
  page,
}) => {
  // Given
  await page.addInitScript(() => {
    const original = Reflect.get(IDBFactory.prototype, 'open');
    IDBFactory.prototype.open = function (this: IDBFactory, name: string, version?: number) {
      const request = original.call(this, name, version);
      if (name !== 'greenwood-player') return request;
      return new Proxy(request, {
        get(target, property) {
          const value: unknown = Reflect.get(target, property, target);
          return typeof value === 'function' ? (value.bind(target) as unknown) : value;
        },
        set(target, property, value: unknown) {
          if (property === 'onsuccess' && typeof value === 'function') {
            target.onsuccess = (event) => {
              Object.defineProperty(window, 'releaseSaveLoad', {
                value: () => {
                  IDBFactory.prototype.open = original;
                  Reflect.apply(value, target, [event]);
                },
              });
            };
            return true;
          }
          return Reflect.set(target, property, value, target);
        },
      });
    };
  });
  await page.goto('./');
  await page.waitForFunction(() => typeof Reflect.get(window, 'releaseSaveLoad') === 'function');
  const extension = await page.locator('canvas').evaluateHandle((element) => {
    const loss = (element as HTMLCanvasElement)
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context');
    if (!loss) throw new Error('Browser does not support context recovery testing');
    return loss;
  });
  // When
  await extension.evaluate(
    (loss) =>
      new Promise<void>((resolve) => {
        document.querySelector('canvas')!.addEventListener('webglcontextlost', () => resolve(), {
          once: true,
        });
        loss.loseContext();
      }),
  );
  await page.evaluate(() => {
    const release: unknown = Reflect.get(window, 'releaseSaveLoad');
    if (typeof release !== 'function') throw new Error('Save load was not delayed');
    (release as () => void)();
  });
  await page.locator('#fishing-controls').waitFor();
  await durable(page);
  const duringLoss = {
    graphics: await page.locator('output').innerText(),
    fishing: await page.locator('#fishing-status').innerText(),
    disabled: await page.locator('#cast-button').isDisabled(),
    paused: (await readSlot(page)).current.session.fishing.clock.paused,
  };
  await extension.evaluate((loss) => loss.restoreContext());
  await page.getByText('Scene ready').waitFor();
  await extension.dispose();
  // Then
  expect({
    duringLoss,
    afterRestoration: await page.locator('#cast-button').isEnabled(),
  }).toEqual({
    duringLoss: {
      graphics: 'Restoring graphics…',
      fishing: 'Fishing paused',
      disabled: true,
      paused: true,
    },
    afterRestoration: true,
  });
});

async function lockSaveSlot(blocker: Page) {
  await blocker.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('greenwood-player', 1);
        request.onerror = () => reject(new Error('Could not open contention database'));
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction('sessions', 'readwrite');
          const store = transaction.objectStore('sessions');
          let stop = false;
          Object.defineProperty(window, 'releaseSaveLock', {
            value: () => {
              stop = true;
            },
          });
          Object.defineProperty(window, 'saveLockDone', {
            value: new Promise<void>((done, fail) => {
              transaction.oncomplete = () => {
                database.close();
                done();
              };
              transaction.onabort = () => {
                database.close();
                fail(new Error('Contention transaction aborted'));
              };
            }),
          });
          // Keep a genuine exclusive transaction alive with reads only.
          function readAgain() {
            const get = store.get('player');
            get.onsuccess = () => {
              resolve();
              if (!stop) readAgain();
            };
            get.onerror = () => reject(new Error('Contention read failed'));
          }
          readAgain();
        };
      }),
  );
}

async function releaseSaveSlot(blocker: Page) {
  await blocker.evaluate(async () => {
    (Reflect.get(window, 'releaseSaveLock') as (() => void) | undefined)?.();
    await (Reflect.get(window, 'saveLockDone') as Promise<void> | undefined);
  });
}

async function openLocker(blocker: Page, gameUrl: string) {
  await blocker.route('**/save-lock.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Save lock</title>' }),
  );
  await blocker.goto(new URL('save-lock.html', gameUrl).href);
}

test('Given_TheCatchWriteIsQueuedBehindAnotherTransaction_When_ClosingAndReopening_Then_OneCatchIsRecoveredExactlyOnce', async ({
  page,
  context,
}) => {
  // Given
  await openGame(page);
  const url = page.url();
  const blocker = await context.newPage();
  await openLocker(blocker, url);
  await page.bringToFront();
  await cast(page);
  await activeTime(page, 9000);
  await durable(page);
  await lockSaveSlot(blocker);
  let reopened: Page | undefined;
  try {
    // When
    await strike(page);
    const pendingBeforeClose = await page.evaluate(
      () =>
        Object.keys(localStorage).filter((key) => key.startsWith('greenwood-pending-catch:'))
          .length,
    );
    await page.close();
    reopened = await context.newPage();
    await reopened.goto(url);
    await releaseSaveSlot(blocker);
    await durable(reopened);
    const first = (await readSlot(reopened)).current.session.journal;
    await reopened.reload();
    await durable(reopened);
    const second = (await readSlot(reopened)).current.session.journal;
    const pendingAfterRecovery = await reopened.evaluate(
      () =>
        Object.keys(localStorage).filter((key) => key.startsWith('greenwood-pending-catch:'))
          .length,
    );
    // Then
    const expected = [
      {
        id: 1,
        speciesId: 'roach',
        name: 'Roach',
        encounter: 'small',
        lengthMm: 284,
        weightGrams: 463,
      },
    ];
    expect({ pendingBeforeClose, first, second, pendingAfterRecovery }).toEqual({
      pendingBeforeClose: 1,
      first: expected,
      second: expected,
      pendingAfterRecovery: 0,
    });
  } finally {
    await releaseSaveSlot(blocker);
    await blocker.close();
    await reopened?.close();
  }
});

test('Given_AnInvalidRecoveryMarkerAndAValidSave_When_Reopening_Then_ExistingCatchHistoryIsPreservedWithAWarning', async ({
  page,
}) => {
  // Given
  await openGame(page);
  await catchRoach(page);
  const journal = (await readSlot(page)).current.session.journal;
  const key = 'greenwood-pending-catch:7dfbfc66-2d54-47d5-9ffc-ff47b9602b41';
  await page.evaluate((storageKey) => localStorage.setItem(storageKey, '{"version":999}'), key);
  // When
  await page.reload();
  await durable(page);
  const after = await readSlot(page);
  // Then
  expect({
    journal: after.current.session.journal,
    marker: await page.evaluate((storageKey) => localStorage.getItem(storageKey), key),
    warning: await page.locator('#save-status').innerText(),
  }).toEqual({
    journal,
    marker: '{"version":999}',
    warning: 'Last checkpoint saved on this device. Pending catch recovery needs attention.',
  });
});

test('Given_SynchronousRecoveryStorageFails_When_LandingACatch_Then_TheWarningPrecedesTheAuthoritativeSave', async ({
  page,
  context,
}) => {
  // Given
  await openGame(page);
  const blocker = await context.newPage();
  await openLocker(blocker, page.url());
  await page.bringToFront();
  await cast(page);
  await activeTime(page, 9000);
  await durable(page);
  await page.evaluate(() => {
    const original = Reflect.get(Storage.prototype, 'setItem');
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith('greenwood-pending-catch:'))
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      original.call(this, key, value);
    };
  });
  await lockSaveSlot(blocker);
  try {
    // When
    await strike(page);
    const warning = await page.locator('#save-status').innerText();
    await releaseSaveSlot(blocker);
    await durable(page);
    // Then
    expect({ warning, journal: (await readSlot(page)).current.session.journal }).toEqual({
      warning: 'Saving progress… Immediate catch recovery unavailable; keep this page open.',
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
    });
  } finally {
    await releaseSaveSlot(blocker);
    await blocker.close();
  }
});
