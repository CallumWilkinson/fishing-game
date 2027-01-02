import { expect, test, type Page } from '@playwright/test';

test('Given_ProductionBuild_When_OpeningSettings_Then_TheBuiltRevisionIsDisplayed', async ({
  page,
}) => {
  // Given
  const revision = process.env.VITE_BUILD_REVISION ?? 'local';
  await page.goto('./');
  await page.getByText('Scene ready').waitFor();
  // When
  await page.getByText('Settings', { exact: true }).click();
  const label = page.getByText(`Build ${revision.slice(0, 12)}`, { exact: true });
  await label.scrollIntoViewIfNeeded();
  const actual = { visible: await label.isVisible(), revision: await label.getAttribute('title') };
  // Then
  expect(actual).toEqual({ visible: true, revision });
});

test('Given_ExistingOriginData_When_ReloadingTheProductionBuild_Then_TheDataRemainsIntact', async ({
  page,
}) => {
  // Given
  await page.goto('./');
  await page.getByText('Scene ready').waitFor();
  const sentinel = 'original development playtest data';
  await storageProbe(page, sentinel);
  // When
  await page.reload();
  await page.getByText('Scene ready').waitFor();
  const actual = await storageProbe(page);
  // Then
  expect(actual).toEqual({ browserStorage: sentinel, database: sentinel });
});

// Independent origin data, not a player save or a production offline fixture.
async function storageProbe(page: Page, value?: string) {
  return page.evaluate(async (next) => {
    const key = 'pages-deployment-probe';
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(key, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('probe');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Cannot open probe database'));
    });
    try {
      if (next !== undefined) {
        localStorage.setItem(key, next);
        await new Promise<void>((resolve, reject) => {
          const write = database.transaction('probe', 'readwrite');
          write.oncomplete = () => resolve();
          write.onabort = () => reject(write.error ?? new Error('Probe write aborted'));
          write.objectStore('probe').put(next, key);
        });
      }
      const stored = await new Promise<unknown>((resolve, reject) => {
        const read = database.transaction('probe').objectStore('probe').get(key);
        read.onsuccess = () => resolve(read.result as unknown);
        read.onerror = () => reject(read.error ?? new Error('Cannot read probe'));
      });
      return { browserStorage: localStorage.getItem(key), database: stored };
    } finally {
      database.close();
    }
  }, value);
}
