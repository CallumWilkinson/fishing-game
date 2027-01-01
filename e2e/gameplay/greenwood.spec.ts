import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

test('Given_Greenwood_When_RequestingRenderDetails_Then_RealGeometryFitsMobileBudgets', async ({
  page,
  hasTouch,
}, testInfo) => {
  // Given
  await page.goto('./?previewTime=0');
  await page.getByText('Scene ready').waitFor();
  await page.screenshot({ path: testInfo.outputPath('greenwood-preview.png') });
  const details = page.getByRole('button', { name: 'Show details' });
  // When
  await activate(details, hasTouch);
  const status = await page.getByRole('status').innerText();
  const match = /^(\d+) draw calls · (\d+) triangles$/.exec(status);
  const calls = Number(match?.[1]);
  const triangles = Number(match?.[2]);
  console.info('Greenwood render', testInfo.project.name, status);
  // Then
  expect(calls > 1 && calls <= 50 && triangles > 1008 && triangles <= 50_000, status).toBe(true);
});

test('Given_Greenwood_When_AuditingTheProductionPage_Then_NoAccessibilityViolations', async ({
  page,
}) => {
  // Given
  await page.goto('./?previewTime=0');
  await page.getByText('Scene ready').waitFor();
  // When
  const result = await new AxeBuilder({ page }).analyze();
  // Then
  expect(result.violations.map((issue) => issue.id)).toEqual([]);
});

test('Given_Greenwood_When_RestoringLostGraphics_Then_TheIdenticalSceneIsRendered', async ({
  page,
}) => {
  // Given
  await page.goto('./?previewTime=0');
  await page.getByText('Scene ready').waitFor();
  const canvas = page.locator('canvas');
  const before = await canvas.screenshot();
  const extension = await canvas.evaluateHandle((element) => {
    const control = (element as HTMLCanvasElement)
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context');
    if (!control) throw new Error('Browser does not support context recovery testing');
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

test('Given_Greenwood_When_ResizingTheWindow_Then_TheCanvasMatchesTheNewViewport', async ({
  page,
}) => {
  // Given
  await page.goto('./?previewTime=0');
  await page.getByText('Scene ready').waitFor();
  const dimensions = page.viewportSize()!;
  const ratio = Math.min(await page.evaluate(() => devicePixelRatio), 1.5);
  const expected = {
    cssWidth: dimensions.height,
    cssHeight: dimensions.width,
    bufferWidth: Math.floor(dimensions.height * ratio),
    bufferHeight: Math.floor(dimensions.width * ratio),
  };
  // When
  await page.setViewportSize({ width: expected.cssWidth, height: expected.cssHeight });
  await page.waitForFunction(({ bufferWidth, bufferHeight }) => {
    const canvas = document.querySelector('canvas');
    return canvas?.width === bufferWidth && canvas.height === bufferHeight;
  }, expected);
  const actual = await page.locator('canvas').evaluate((element: HTMLCanvasElement) => ({
    cssWidth: element.clientWidth,
    cssHeight: element.clientHeight,
    bufferWidth: element.width,
    bufferHeight: element.height,
  }));
  // Then
  expect(actual).toEqual(expected);
});

test('Given_Greenwood_When_ChangingOrientation_Then_TheViewMatchesAFreshScene', async ({
  page,
}) => {
  // Given
  await page.goto('./?previewTime=0');
  await page.getByText('Scene ready').waitFor();
  const dimensions = page.viewportSize()!;
  const ratio = Math.min(await page.evaluate(() => devicePixelRatio), 1.5);
  // When
  await page.setViewportSize({ width: dimensions.height, height: dimensions.width });
  await page.waitForFunction(
    ({ width, height }) => {
      const canvas = document.querySelector('canvas');
      return canvas?.width === width && canvas.height === height;
    },
    { width: Math.floor(dimensions.height * ratio), height: Math.floor(dimensions.width * ratio) },
  );
  const resized = await page.locator('canvas').screenshot();
  await page.reload();
  await page.getByText('Scene ready').waitFor();
  const fresh = await page.locator('canvas').screenshot();
  // Then
  expect(resized.equals(fresh)).toBe(true);
});

test('Given_UnavailableWebGL_When_OpeningGreenwood_Then_AUsefulFallbackAppears', async ({
  page,
}) => {
  // Given
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null });
  });
  // When
  await page.goto('./?previewTime=0');
  // Then
  await expect(page.getByRole('status')).toHaveText(
    'Unable to load the scene. Please check WebGL 2 support.',
  );
});

async function activate(button: Locator, hasTouch: boolean) {
  if (hasTouch) await button.tap();
  else await button.click();
}
