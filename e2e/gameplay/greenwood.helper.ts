import type { Page } from '@playwright/test';

export async function fixedGraphics(page: Page, preset = 'medium') {
  await page.getByText('Settings', { exact: true }).click();
  await page.getByLabel('Graphics preset').selectOption(preset);
  await page.getByLabel('Adaptive resolution').uncheck();
  await page.getByText('Settings', { exact: true }).click();
}

export async function openFixedGreenwood(page: Page, second: number, preset = 'medium') {
  await page.goto(`./?previewTime=${second}`);
  await page.getByText('Scene ready').waitFor();
  await fixedGraphics(page, preset);
}

export async function renderMetrics(page: Page) {
  const status = await page.getByRole('status').innerText();
  const match = /^(\d+) draw calls · (\d+) triangles$/.exec(status);
  if (!match) throw new Error('Missing real renderer statistics: ' + status);
  return { calls: Number(match[1]), triangles: Number(match[2]) };
}
