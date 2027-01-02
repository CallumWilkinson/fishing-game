import { expect, test } from '@playwright/test';
import { openFixedGreenwood } from './greenwood.helper';

for (const [phase, second] of [
  ['day', 900],
  ['night', 2700],
] as const) {
  test(`Given_Fixed${phase}Greenwood_When_Rendering_Then_TheWorldMatchesItsReference`, async ({
    page,
  }, testInfo) => {
    // Given
    await openFixedGreenwood(page, second, 'medium');
    // When
    // Use the same geometry-only comparison policy as the founding lake.
    await page.addStyleTag({ content: 'header,footer {visibility:hidden;}' });
    const world = page.locator('canvas');
    await world.screenshot({ path: testInfo.outputPath(`greenwood-${phase}.png`) });
    // Then
    await expect(world).toHaveScreenshot(`greenwood-${phase}.png`, { maxDiffPixels: 0 });
  });
}
