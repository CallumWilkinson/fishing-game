import { expect, test } from '@playwright/test';

test.describe.configure({ retries: 1 });

test('Given_TransientFailure_When_Retrying_Then_TheRunStillFails', async ({ page }, info) => {
  // Given
  const title = ['First attempt', 'Recovered'][info.retry];
  // When
  await page.setContent(`<title>${title}</title>`);
  // Then
  expect(await page.title()).toBe('Recovered');
});
