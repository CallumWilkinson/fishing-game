import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

const foundationUrl = 'http://127.0.0.1:4188/fishing-game/';

test('Given_VisibleLake_When_RequestingDetails_Then_TheSceneHasGeometry', async ({
  page,
  hasTouch,
}) => {
  // Given
  await page.goto(foundationUrl);
  const button = page.getByRole('button', { name: 'Show details' });
  // When
  await activate(button, hasTouch);
  // Then
  await expect(page.getByRole('status')).toHaveText(/^1 draw call · [1-9]\d* triangles$/);
});

test('Given_RenderedLake_When_AuditingThePage_Then_NoAccessibilityViolations', async ({ page }) => {
  // Given
  await page.goto(foundationUrl);
  await page.getByText('Scene ready').waitFor();
  // When
  const results = await new AxeBuilder({ page }).analyze();
  // Then
  expect(results.violations.map((issue) => issue.id)).toEqual([]);
});

test('Given_LostContext_When_RestoringGraphics_Then_TheSceneRendersAgain', async ({ page }) => {
  // Given
  await page.goto(foundationUrl);
  await page.getByText('Scene ready').waitFor();
  const canvas = page.locator('canvas');
  const before = await canvas.screenshot();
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
  const restored = await canvas.screenshot();
  // Then
  expect(restored.equals(before)).toBe(true);
});

test('Given_FixedScene_When_DrawingAFrame_Then_ItFitsMobileBudgets', async ({ page }) => {
  // Given
  await page.goto(foundationUrl);
  await page.getByText('Scene ready').waitFor();
  // When
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const details = await page.getByRole('status').innerText();
  const match = /^(\d+) draw calls? · (\d+) triangles$/.exec(details);
  const calls = Number(match?.[1]);
  const triangles = Number(match?.[2]);
  // Then
  expect(calls > 0 && calls <= 50 && triangles > 0 && triangles <= 50_000, details).toBe(true);
});

async function activate(button: Locator, hasTouch: boolean) {
  if (hasTouch) await button.tap();
  else await button.click();
}

test('Given_FixedCamera_When_DrawingLake_Then_TheLandscapeMatchesTheReference', async ({
  page,
}) => {
  // Given
  await page.goto(foundationUrl);
  await page.getByText('Scene ready').waitFor();
  // When
  // Compare the rendered geometry independently of platform-specific system fonts.
  await page.addStyleTag({ content: 'header,footer {visibility:hidden;}' });
  const lake = page.locator('canvas');
  // Then
  await expect(lake).toHaveScreenshot('lake.png', { maxDiffPixels: 0 });
});
