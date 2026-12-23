import { expect, test } from '@playwright/test';

test('Given_FoundationScene_When_OpeningGame_Then_SceneBecomesReady', async ({ page }) => {
  // Given
  const status = page.getByRole('status');
  // When
  await page.goto('./');
  // Then
  await expect(status).toHaveText('Scene ready');
});
