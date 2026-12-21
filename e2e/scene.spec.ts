import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('Given_VisibleLake_When_RequestingDetails_Then_TheSceneHasGeometry', async ({
  page,
  hasTouch,
}) => {
  // Given
  await page.goto('./');
  const button = page.getByRole('button', { name: 'Show details' });
  // When
  if (hasTouch) await button.tap();
  else await button.click();
  // Then
  await expect(page.getByRole('status')).toHaveText(/^1 draw call · [1-9]\d* triangles$/);
});

test('Given_RenderedLake_When_AuditingThePage_Then_NoAccessibilityViolations', async ({ page }) => {
  // Given
  await page.goto('./');
  await page.getByText('Scene ready').waitFor();
  // When
  const results = await new AxeBuilder({ page }).analyze();
  // Then
  expect(results.violations.map((issue) => issue.id)).toEqual([]);
});

test('Given_LostContext_When_RestoringGraphics_Then_TheSceneRendersAgain', async ({ page }) => {
  // Given
  await page.goto('./');
  await page.getByText('Scene ready').waitFor();
  const canvas = page.locator('canvas');
  const extension = await canvas.evaluateHandle((element) => {
    const control = (element as HTMLCanvasElement)
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context');
    if (!control) throw new Error('Browser does not support WebGL context recovery tests');
    return control;
  });
  await extension.evaluate((control) => control.loseContext());
  await page.getByText('Restoring graphics…').waitFor();
  // When
  await extension.evaluate((control) => control.restoreContext());
  await page.getByText('Scene ready').waitFor();
  await page.getByRole('button', { name: 'Show details' }).click();
  // Then
  await expect(page.getByRole('status')).toHaveText(/^1 draw call · [1-9]\d* triangles$/);
});
