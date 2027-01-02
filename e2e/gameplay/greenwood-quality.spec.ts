import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openFixedGreenwood, renderMetrics } from './greenwood.helper';

for (const second of [900, 2700]) {
  test(`Given_AllPresetsAtSecond${second}_When_Rendering_Then_ActualRenderWorkFitsTheBudgets`, async ({
    page,
  }, testInfo) => {
    // Given
    await openFixedGreenwood(page, second, 'low');
    await page.getByRole('button', { name: 'Show details' }).click();
    await page.getByText('Settings', { exact: true }).click();
    const preset = page.getByLabel('Graphics preset');
    const results: { preset: string; calls: number; triangles: number }[] = [];
    // When
    for (const name of ['low', 'medium', 'high', 'ultra']) {
      await preset.selectOption(name);
      results.push({ preset: name, ...(await renderMetrics(page)) });
    }
    console.info('Greenwood quality budgets', testInfo.project.name, second, results);
    const actual = summarizeWork(results);
    // Then
    expect(actual).toEqual({ inBudget: true, workIncreases: true });
  });
}

test('Given_ManualUltraSettings_When_ChangingDetailsAndResizing_Then_TheUserChoicesAreRetained', async ({
  page,
}) => {
  // Given
  await openFixedGreenwood(page, 900, 'ultra');
  await page.getByText('Settings', { exact: true }).click();
  await page.getByLabel('Shadows').selectOption('off');
  await page.getByLabel('Reflections').selectOption('low');
  await page.getByLabel('Vegetation').selectOption('low');
  await page.getByLabel('Water detail').selectOption('medium');
  const dimensions = page.viewportSize()!;
  // When
  await page.setViewportSize({ width: dimensions.height, height: dimensions.width });
  const actual = {
    preset: await page.getByLabel('Graphics preset').inputValue(),
    shadows: await page.getByLabel('Shadows').inputValue(),
    reflections: await page.getByLabel('Reflections').inputValue(),
    vegetation: await page.getByLabel('Vegetation').inputValue(),
    water: await page.getByLabel('Water detail').inputValue(),
    adaptive: await page.getByLabel('Adaptive resolution').isChecked(),
  };
  // Then
  expect(actual).toEqual({
    preset: 'ultra',
    shadows: 'off',
    reflections: 'low',
    vegetation: 'low',
    water: 'medium',
    adaptive: false,
  });
});

test('Given_ManualUltraQuality_When_EnablingBatterySaving_Then_TheBufferShrinksWithoutChangingThePreset', async ({
  page,
}) => {
  // Given
  await openFixedGreenwood(page, 900, 'ultra');
  const canvas = page.locator('canvas');
  const width = await canvas.evaluate((element: HTMLCanvasElement) => element.width);
  await page.getByText('Settings', { exact: true }).click();
  // When
  await page.getByLabel('Battery saving').check();
  const after = await canvas.evaluate((element: HTMLCanvasElement) => element.width);
  const selected = await page.getByLabel('Graphics preset').inputValue();
  // Then
  expect({ smaller: after < width, selected }).toEqual({ smaller: true, selected: 'ultra' });
});

test('Given_NightWithSettingsOpen_When_AuditingAccessibility_Then_NoViolationsAreReported', async ({
  page,
}) => {
  // Given
  await openFixedGreenwood(page, 2700, 'high');
  await page.getByText('Settings', { exact: true }).click();
  // When
  const result = await new AxeBuilder({ page }).analyze();
  // Then
  expect(result.violations.map((issue) => issue.id)).toEqual([]);
});

test('Given_ManualMediumQuality_When_ChangingVegetationAlone_Then_RenderWorkDecreases', async ({
  page,
}) => {
  // Given
  await openFixedGreenwood(page, 900, 'medium');
  await page.getByRole('button', { name: 'Show details' }).click();
  const before = await renderMetrics(page);
  await page.getByText('Settings', { exact: true }).click();
  // When
  await page.getByLabel('Vegetation').selectOption('low');
  const after = await renderMetrics(page);
  // Then
  expect(after.triangles).toBeLessThan(before.triangles);
});

function summarizeWork(results: { calls: number; triangles: number }[]) {
  const inBudget = results.every(
    ({ calls, triangles }) => calls > 1 && calls <= 50 && triangles > 1008 && triangles <= 50_000,
  );
  const workIncreases =
    results[0]!.triangles < results[1]!.triangles &&
    results[1]!.triangles < results[2]!.triangles &&
    results[2]!.triangles <= results[3]!.triangles;
  return { inBudget, workIncreases };
}
