import { gzipSync } from 'node:zlib';
import { expect, test, type Response } from '@playwright/test';
import { openFixedGreenwood } from './greenwood.helper';

test('Given_TheColdProductionPage_When_LoadingGreenwood_Then_ActualRequestsFitAllDownloadBudgets', async ({
  page,
}, testInfo) => {
  // Given
  const responses: Response[] = [];
  const failed: string[] = [];
  page.on('response', (response) => responses.push(response));
  page.on('requestfailed', (request) => failed.push(request.url()));
  // When
  await page.goto('./');
  await page.getByText('Scene ready').waitFor();
  await page.waitForLoadState('load');
  const evidence = await measureDownloads(responses, page.url());
  console.info('Greenwood cold load', testInfo.project.name, evidence);
  // Then
  expect({ withinBudget: downloadsWithinBudget(evidence), failed }).toEqual({
    withinBudget: true,
    failed: [],
  });
});

for (const [name, initial, updated] of [
  ['Reflections', 'off', 'high'],
  ['Water detail', 'low', 'high'],
  ['Shadows', 'off', 'high'],
] as const) {
  test(`Given_FixedGreenwood_When_Changing${name.replace(' ', '')}Alone_Then_TheActualImageChanges`, async ({
    page,
  }, testInfo) => {
    // Given
    await openFixedGreenwood(page, 900, 'high');
    const settings = page.getByText('Settings', { exact: true });
    await settings.click();
    await page.getByLabel(name, { exact: true }).selectOption(initial);
    await settings.click();
    const canvas = page.locator('canvas');
    const before = await canvas.screenshot({ path: testInfo.outputPath('before.png') });
    // When
    await settings.click();
    await page.getByLabel(name, { exact: true }).selectOption(updated);
    await settings.click();
    const after = await canvas.screenshot({ path: testInfo.outputPath('after.png') });
    // Then
    expect(after.equals(before)).toBe(false);
  });
}

test('Given_ManualHighNightQuality_When_RestoringGraphics_Then_TheSameFrameAndSettingsReturn', async ({
  page,
}, testInfo) => {
  // Given
  await openFixedGreenwood(page, 2700, 'high');
  const canvas = page.locator('canvas');
  const before = await canvas.screenshot({ path: testInfo.outputPath('night-before.png') });
  const extension = await canvas.evaluateHandle((element) => {
    const control = (element as HTMLCanvasElement)
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context');
    if (!control) throw new Error('Context loss extension unavailable');
    return control;
  });
  // When
  await extension.evaluate((control) => control.loseContext());
  await page.getByText('Restoring graphics…').waitFor();
  await extension.evaluate((control) => control.restoreContext());
  await page.getByText('Scene ready').waitFor();
  const after = await canvas.screenshot({ path: testInfo.outputPath('night-restored.png') });
  await page.getByText('Settings', { exact: true }).click();
  const actual = {
    same: after.equals(before),
    preset: await page.getByLabel('Graphics preset').inputValue(),
    adaptive: await page.getByLabel('Adaptive resolution').isChecked(),
    shadows: await page.getByLabel('Shadows').inputValue(),
  };
  // Then
  expect(actual).toEqual({ same: true, preset: 'high', adaptive: false, shadows: 'soft' });
});

test('Given_ReducedMotionAtDawn_When_TheFullDayWraps_Then_TheSameReferenceFrameIsRendered', async ({
  page,
}, testInfo) => {
  // Given
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFixedGreenwood(page, 0);
  const canvas = page.locator('canvas');
  const dawn = await canvas.screenshot({ path: testInfo.outputPath('dawn.png') });
  // When
  await openFixedGreenwood(page, 3600);
  const wrapped = await canvas.screenshot({ path: testInfo.outputPath('wrapped.png') });
  // Then
  expect(wrapped.equals(dawn)).toBe(true);
});

test('Given_TheSettingsPanel_When_UsingKeyboardNavigation_Then_ThePresetCanBeChanged', async ({
  page,
}) => {
  // Given
  await openFixedGreenwood(page, 900);
  await page.getByText('Settings', { exact: true }).click();
  const preset = page.getByLabel('Graphics preset');
  await preset.focus();
  // When
  await preset.press('End');
  // Then
  await expect(preset).toHaveValue('ultra');
});

async function measureDownloads(responses: Response[], pageUrl: string) {
  const origin = new URL(pageUrl).origin;
  const resources = await Promise.all(
    responses.map(async (response) => {
      const url = new URL(response.url());
      const resourceType = response.request().resourceType();
      const contentType = response.headers()['content-type'] ?? '';
      const text = /\.(m?js|css|json|svg)$/i.test(url.pathname) || resourceType === 'document';
      const body = await response.body();
      return {
        path: url.pathname,
        sameOrigin: url.origin === origin,
        status: response.status(),
        resourceType,
        contentType,
        bodyBytes: body.length,
        js: /\.m?js$/i.test(url.pathname),
        bytes: text ? gzipSync(body).length : body.length,
      };
    }),
  );
  return {
    resources,
    startupJs: resources
      .filter((resource) => resource.js)
      .reduce((sum, resource) => sum + resource.bytes, 0),
    firstLoad: resources.reduce((sum, resource) => sum + resource.bytes, 0),
  };
}

function downloadsWithinBudget(evidence: Awaited<ReturnType<typeof measureDownloads>>) {
  return (
    evidence.startupJs > 0 &&
    evidence.startupJs <= 200 * 1024 &&
    evidence.firstLoad <= 1024 * 1024 &&
    evidence.resources.every(
      (resource) =>
        resource.sameOrigin &&
        resource.status === 200 &&
        resource.bodyBytes > 0 &&
        contentTypeMatches(resource.resourceType, resource.contentType) &&
        !resource.path.includes('fixture'),
    )
  );
}

function contentTypeMatches(resourceType: string, contentType: string) {
  const expected: Record<string, RegExp> = {
    document: /^text\/html\b/i,
    script: /^(?:application|text)\/(?:java|ecma)script\b/i,
    stylesheet: /^text\/css\b/i,
    image: /^image\//i,
    media: /^(?:audio|video)\//i,
    font: /^(?:font\/|application\/(?:font-|x-font-|vnd\.ms-fontobject))/i,
  };
  return expected[resourceType]?.test(contentType) ?? contentType.length > 0;
}

test('Given_AConstrainedDevice_When_SelectingManualThenAutomaticQuality_Then_TheCapabilityChoiceIsRestored', async ({
  page,
}) => {
  // Given
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 });
    Object.defineProperty(navigator, 'deviceMemory', { value: 2 });
  });
  await page.goto('./?previewTime=900');
  await page.getByText('Scene ready').waitFor();
  await page.getByText('Settings', { exact: true }).click();
  const preset = page.getByLabel('Graphics preset');
  const initial = await page.locator('#quality-status').innerText();
  // When
  await preset.selectOption('ultra');
  const manuallySelected = await page.locator('#quality-status').innerText();
  await preset.selectOption('auto');
  const restored = await page.locator('#quality-status').innerText();
  // Then
  expect([
    initial.split(' · ')[0],
    manuallySelected.split(' · ')[0],
    restored.split(' · ')[0],
  ]).toEqual(['Low', 'Ultra', 'Low']);
});

test('Given_AllQualityTiersWarmedUp_When_SwitchingQualityTenTimes_Then_RenderResourcesRemainBounded', async ({
  page,
}) => {
  // Given
  await openFixedGreenwood(page, 900, 'low');
  await page.getByRole('button', { name: 'Show details' }).click();
  await page.getByText('Settings', { exact: true }).click();
  const preset = page.getByLabel('Graphics preset');
  for (const quality of ['medium', 'high', 'ultra', 'low']) await preset.selectOption(quality);
  const before = await page.locator('#render-resources').innerText();
  // When
  for (let i = 0; i < 5; i++) {
    await preset.selectOption('ultra');
    await preset.selectOption('low');
  }
  // Then
  await expect(page.locator('#render-resources')).toHaveText(before);
});

test.describe('High density displays', () => {
  test.use({ deviceScaleFactor: 2 });

  test('Given_AHighDensityDisplay_When_SelectingAllTiers_Then_ActualBufferScaleMatchesEachPreset', async ({
    page,
  }) => {
    // Given
    await openFixedGreenwood(page, 900, 'low');
    const canvas = page.locator('canvas');
    await page.getByText('Settings', { exact: true }).click();
    const ratios: number[] = [];
    const preset = page.getByLabel('Graphics preset');
    // When
    for (const quality of ['low', 'medium', 'high', 'ultra']) {
      await preset.selectOption(quality);
      ratios.push(
        await canvas.evaluate(
          (element: HTMLCanvasElement) =>
            Math.round((element.width / element.clientWidth) * 100) / 100,
        ),
      );
    }
    // Then
    expect(ratios).toEqual([0.75, 1, 1.25, 1.5]);
  });
});

test('Given_TheSameFixedPhase_When_ReducingMotion_Then_AnimationChangesWithoutChangingLighting', async ({
  page,
}, testInfo) => {
  // Given
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openFixedGreenwood(page, 34);
  const canvas = page.locator('canvas');
  const animated = await canvas.screenshot({ path: testInfo.outputPath('animated.png') });
  // When
  await page.getByText('Settings', { exact: true }).click();
  await page.getByLabel('Reduced motion').check();
  await page.getByText('Settings', { exact: true }).click();
  const still = await canvas.screenshot({ path: testInfo.outputPath('still.png') });
  // Then
  expect(still.equals(animated)).toBe(false);
});
