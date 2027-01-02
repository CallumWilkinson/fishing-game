import { expect, test } from '@playwright/test';
import { openFixedGreenwood } from './greenwood.helper';

test('Given_FixedEnvironmentTimes_When_RenderingFourPhases_Then_EachPhaseIsDistinct', async ({
  page,
}, testInfo) => {
  // Given
  const phases = [0, 900, 1800, 2700];
  const frames: Buffer[] = [];
  // When
  for (const second of phases) {
    await openFixedGreenwood(page, second);
    frames.push(
      await page.locator('canvas').screenshot({
        path: testInfo.outputPath(`greenwood-${second}.png`),
      }),
    );
  }
  // Then
  expect(new Set(frames.map((frame) => frame.toString('base64'))).size).toBe(4);
});

test('Given_TheLivePreview_When_HiddenForTenMinutes_Then_TheActivePhaseDoesNotJump', async ({
  page,
}) => {
  // Given
  await page.clock.install();
  await page.goto('./');
  await page.getByText('Scene ready').waitFor();
  await page.getByRole('button', { name: 'Show details' }).click();
  const before = await page.evaluate(() => {
    const label = document.querySelector('#preview-time')?.textContent;
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    return label;
  });
  // When
  await page.clock.fastForward(610000);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(2000);
  const restored = await page.locator('#preview-time').innerText();
  // Then
  const elapsed = phaseSeconds(restored) - phaseSeconds(before ?? '');
  expect(elapsed >= 1 && elapsed <= 3, `resumed elapsed seconds: ${elapsed}`).toBe(true);
});

test('Given_AnAnimatedLake_When_RenderingAtDifferentSeconds_Then_TheCanvasChanges', async ({
  page,
}, testInfo) => {
  // Given
  await openFixedGreenwood(page, 30);
  const first = await page
    .locator('canvas')
    .screenshot({ path: testInfo.outputPath('motion-before.png') });
  // When
  await openFixedGreenwood(page, 34);
  const second = await page
    .locator('canvas')
    .screenshot({ path: testInfo.outputPath('motion-after.png') });
  // Then
  expect(second.equals(first)).toBe(false);
});

test('Given_AFixedNightScene_When_RecoveringGraphicsThreeTimes_Then_TheSameImageReturns', async ({
  page,
}) => {
  // Given
  await openFixedGreenwood(page, 2700);
  const canvas = page.locator('canvas');
  const first = await canvas.screenshot();
  const matches: boolean[] = [];
  // When
  for (let i = 0; i < 3; i++) {
    const extension = await canvas.evaluateHandle((element) => {
      const control = (element as HTMLCanvasElement)
        .getContext('webgl2')
        ?.getExtension('WEBGL_lose_context');
      if (!control) throw new Error('Browser does not support context recovery testing');
      return control;
    });
    await extension.evaluate((control) => control.loseContext());
    await page.getByText('Restoring graphics…').waitFor();
    await extension.evaluate((control) => control.restoreContext());
    await page.getByText('Scene ready').waitFor();
    matches.push((await canvas.screenshot()).equals(first));
    await extension.dispose();
  }
  // Then
  expect(matches).toEqual([true, true, true]);
});

test('Given_NoAudioGesture_When_EnablingAndResumingAmbience_Then_OnlyOneContextIsCreated', async ({
  page,
}) => {
  // Given
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    let contexts = 0;
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        document.documentElement.dataset.audioContexts = String(++contexts);
      }
    };
  });
  await page.goto('./');
  await page.getByText('Scene ready').waitFor();
  const count = () => page.locator('html').getAttribute('data-audio-contexts');
  const before = await count();
  await page.getByText('Settings', { exact: true }).click();
  // When
  await page.getByRole('button', { name: 'Enable ambience' }).click();
  await page.getByText('Sound enabled').waitFor();
  await page.getByRole('button', { name: 'Disable ambience' }).click();
  await page.getByRole('button', { name: 'Enable ambience' }).click();
  await page.getByText('Sound enabled').waitFor();
  const after = await count();
  // Then
  expect({ before, after }).toEqual({ before: null, after: '1' });
});

test('Given_AudioIsUnavailable_When_EnablingAmbience_Then_TheSceneRemainsUsable', async ({
  page,
}) => {
  // Given
  await page.addInitScript(() => {
    Object.defineProperty(window, 'AudioContext', {
      value: function () {
        throw new Error('Unavailable audio');
      },
    });
  });
  await page.goto('./');
  await page.getByText('Scene ready').waitFor();
  await page.getByText('Settings', { exact: true }).click();
  // When
  await page.getByRole('button', { name: 'Enable ambience' }).click();
  // Then
  await expect(page.locator('footer')).toContainText(
    /Scene ready.*Sound unavailable\. Try again\./s,
  );
});

test('Given_TheProductionRenderer_When_DrawingNightWater_Then_NoGraphicsErrorsAreReported', async ({
  page,
}) => {
  // Given
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  // When
  await openFixedGreenwood(page, 2700);
  await page.locator('canvas').screenshot();
  // Then
  expect(errors).toEqual([]);
});

function phaseSeconds(label: string) {
  const match = /(\d+):(\d{2})$/.exec(label);
  if (!match) throw new Error('Missing elapsed time: ' + label);
  return Number(match[1]) * 60 + Number(match[2]);
}

test('Given_AmbienceAndMotionControls_When_UsingTheirNativeInputs_Then_TheSelectionsAreApplied', async ({
  page,
  hasTouch,
}) => {
  // Given
  await page.goto('./?previewTime=900');
  await page.getByText('Scene ready').waitFor();
  await page.getByText('Settings', { exact: true }).click();
  const volume = page.getByLabel('Ambient volume');
  const muted = page.getByLabel('Mute ambience');
  const reduced = page.getByLabel('Reduced motion');
  // When
  await volume.focus();
  await volume.press('Home');
  await volume.press('ArrowRight');
  await toggleControl(muted, hasTouch);
  await toggleControl(reduced, hasTouch);
  const actual = {
    volume: await volume.inputValue(),
    muted: await muted.isChecked(),
    reduced: await reduced.isChecked(),
  };
  // Then
  expect(actual).toEqual({ volume: '1', muted: true, reduced: true });
});

async function toggleControl(control: import('@playwright/test').Locator, hasTouch: boolean) {
  if (hasTouch) await control.tap();
  else {
    await control.focus();
    await control.press('Space');
  }
}
