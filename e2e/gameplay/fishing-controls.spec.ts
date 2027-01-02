import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function openGame(page: Page, seed: number) {
  await page.addInitScript((initialSeed) => {
    const original = crypto.getRandomValues.bind(crypto);
    Object.defineProperty(crypto, 'getRandomValues', {
      value: (array: ArrayBufferView<ArrayBuffer>) => {
        if (array instanceof Uint32Array && array.length === 1) {
          array[0] = initialSeed;
          return array;
        }
        return original(array);
      },
    });
  }, seed);
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'));
  await page.goto('./?previewTime=900');
  await page.getByText('Scene ready').waitFor();
}

async function activeTime(page: Page, milliseconds: number) {
  // Each synthetic interval is within the production runtime's 250ms catch-up bound.
  for (let elapsed = 0; elapsed < milliseconds; elapsed += 250) {
    await page.clock.fastForward(Math.min(250, milliseconds - elapsed));
  }
}

async function hold(page: Page, button: Locator, touch: boolean) {
  if (!touch) {
    await button.focus();
    await page.keyboard.down('Space');
    return {
      release: () => page.keyboard.up('Space'),
      cancel: async () => {
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
        await page.keyboard.up('Space');
      },
    };
  }
  const bounds = await button.boundingBox();
  if (!bounds) throw new Error('Missing visible touch control');
  const connection = await page.context().newCDPSession(page);
  await connection.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2, id: 1 }],
  });
  return {
    release: async () => {
      await connection.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await connection.detach();
    },
    cancel: async () => {
      await connection.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await connection.detach();
    },
  };
}

async function cast(page: Page, touch: boolean, chargeMs = 250) {
  const control = await hold(page, page.getByRole('button', { name: 'Hold to cast' }), touch);
  await activeTime(page, chargeMs);
  await control.release();
  await page.getByText('Waiting for a bite').waitFor();
}

async function strike(page: Page, touch: boolean) {
  const bobber = page.getByRole('button', { name: 'Strike the bite' });
  await bobber.waitFor();
  if (touch) await bobber.tap();
  else await bobber.press('Enter');
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

async function combinedFightInputs(
  page: Page,
  hasTouch: boolean,
  restMs: number,
  combinedMs: number,
  releasedMs: number,
) {
  const bobber = page.getByRole('button', { name: 'Strike the bite' });
  if (hasTouch) await bobber.tap();
  else await bobber.click();
  const reel = page.getByRole('button', { name: 'Hold to reel' });
  const left = page.getByRole('button', { name: 'Steer left' });
  const position = async (button: Locator, id: number) => {
    const bounds = await button.boundingBox();
    if (!bounds) throw new Error('Missing fight control');
    return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2, id };
  };
  const reelPoint = await position(reel, 1);
  const leftPoint = await position(left, 2);
  const distance = () =>
    page.locator('#fish-distance').evaluate((element) => (element as HTMLMeterElement).value);
  let connection;
  if (hasTouch) {
    connection = await page.context().newCDPSession(page);
    await connection.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [reelPoint],
    });
  } else {
    await page.mouse.move(reelPoint.x, reelPoint.y);
    await page.mouse.down();
  }
  await activeTime(page, restMs);
  await page.getByText('Fish running right. Release reel and steer against it.').waitFor();
  const before = await distance();
  if (connection) {
    await connection.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [reelPoint, leftPoint],
    });
  } else await page.keyboard.down('ArrowLeft');
  await activeTime(page, combinedMs);
  const steered = await distance();
  if (connection) {
    await connection.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [leftPoint],
    });
  } else await page.keyboard.up('ArrowLeft');
  await activeTime(page, releasedMs);
  const released = await distance();
  if (connection) {
    await connection.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await connection.detach();
  } else await page.mouse.up();
  return { steered: steered - before, released: released - steered };
}

async function playControlledFight(page: Page, maximumSamples: number, sampleMs: number) {
  await page.getByRole('button', { name: 'Hold to reel' }).focus();
  const status = page.locator('#fishing-status');
  let held: string | undefined;
  for (let n = 0; n < maximumSamples; n++) {
    const message = await status.innerText();
    const next = message.includes('resting')
      ? 'Space'
      : message.includes('running right')
        ? 'ArrowLeft'
        : message.includes('running left')
          ? 'ArrowRight'
          : undefined;
    if (held !== next) {
      if (held) await page.keyboard.up(held);
      if (next) await page.keyboard.down(next);
      held = next;
    }
    if (!next) break;
    await activeTime(page, sampleMs);
  }
  if (held) await page.keyboard.up(held);
}

test('Given_AnAimedCast_When_HoldingAndReleasingForHalfASecond_Then_TheBobberReflectsAimAndPower', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 0);
  await page.getByLabel('Aim', { exact: true }).fill('10');
  // When
  await cast(page, hasTouch, 500);
  // Then
  const position = await page.locator('#bobber').evaluate((element) => {
    const marker = element as HTMLButtonElement;
    return { left: marker.style.left, top: marker.style.top };
  });
  expect(position).toEqual({ left: '60%', top: '51.5%' });
});

test('Given_ASeededSmallFish_When_StrikingTheVisibleBite_Then_TheCatchFactsAndRecordAppear', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 0);
  await cast(page, hasTouch);
  await activeTime(page, 8750);
  // When
  await strike(page, hasTouch);
  // Then
  await expect(page.locator('#catch-result')).toHaveText(
    'Roach · 28.4 cm · 0.463 kg · New record!',
  );
});

test('Given_AHeldCast_When_TheInputIsCancelled_Then_TheCastIsReleasedRatherThanStuck', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 0);
  const control = await hold(page, page.getByRole('button', { name: 'Hold to cast' }), hasTouch);
  await activeTime(page, 500);
  // When
  await control.cancel();
  // Then
  await expect(page.locator('#fishing-status')).toHaveText('Waiting for a bite');
});

test('Given_ANearExpiryBite_When_HiddenForAMinuteAndResumed_Then_TheSameFishCanStillBeCaught', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 0);
  await cast(page, hasTouch);
  await activeTime(page, 10250);
  await page.getByRole('button', { name: 'Strike the bite' }).waitFor();
  // When
  await setHidden(page, true);
  await page.clock.fastForward(60_000);
  await setHidden(page, false);
  await strike(page, hasTouch);
  // Then
  await expect(page.locator('#catch-result')).toHaveText(
    'Roach · 28.4 cm · 0.463 kg · New record!',
  );
});

test('Given_ALargeFishFight_When_HoldingReelThenInterrupting_Then_FishStateFreezesAndReelIsReleased', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 4022418577);
  await cast(page, hasTouch);
  await activeTime(page, 10000);
  await strike(page, hasTouch);
  const reeling = await hold(page, page.getByRole('button', { name: 'Hold to reel' }), hasTouch);
  await activeTime(page, 500);
  const measures = () =>
    page.locator('#fight-controls').evaluate((element) => ({
      tension: element.querySelector<HTMLMeterElement>('#fish-tension')!.value,
      stamina: element.querySelector<HTMLMeterElement>('#fish-stamina')!.value,
    }));
  const before = await measures();
  // When
  await setHidden(page, true);
  await page.clock.fastForward(60_000);
  await setHidden(page, false);
  const resumed = await measures();
  await activeTime(page, 250);
  const after = await measures();
  await reeling.release();
  // Then
  expect({ before, resumed, after }).toEqual({
    before: { tension: 50, stamina: 230 },
    resumed: { tension: 50, stamina: 230 },
    after: { tension: 35, stamina: 215 },
  });
});

test('Given_EnterHeldOnAWaitingBobber_When_TheBiteArrives_Then_OnlyAFreshPressCanStrike', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 0);
  await cast(page, hasTouch);
  await page.getByRole('button', { name: 'Bobber, waiting for a bite' }).focus();
  await page.keyboard.down('Enter');
  await activeTime(page, 8750);
  // When
  await page.keyboard.down('Enter');
  const heldStatus = await page.locator('#fishing-status').innerText();
  await page.keyboard.up('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  // Then
  expect({ heldStatus, finalStatus: await page.locator('#fishing-status').innerText() }).toEqual({
    heldStatus: 'Bite! Tap the bobber to strike',
    finalStatus: 'Catch landed',
  });
});

test('Given_AHeldSteeringKeyDuringAnInterruption_When_OnlyARepeatArrives_Then_SteeringRemainsReleased', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 4022418577);
  await cast(page, hasTouch);
  await activeTime(page, 10000);
  await strike(page, hasTouch);
  const reel = page.getByRole('button', { name: 'Hold to reel' });
  await reel.focus();
  await page.keyboard.down('Space');
  await activeTime(page, 1625);
  await page.keyboard.up('Space');
  await page.getByText('Fish running right. Release reel and steer against it.').waitFor();
  await page.keyboard.down('ArrowLeft');
  const measure = () =>
    page.locator('#fish-distance').evaluate((element) => (element as HTMLMeterElement).value);
  const before = await measure();
  // When
  await setHidden(page, true);
  await page.clock.fastForward(60_000);
  await setHidden(page, false);
  await reel.focus();
  await page.keyboard.down('ArrowLeft');
  await activeTime(page, 250);
  await page.keyboard.up('ArrowLeft');
  // Then
  // In a rightward run, neutral steering costs 3 distance units per step.
  expect((await measure()) - before).toBe(45);
});

test('Given_AReelingPlayer_When_CombiningSteeringAndReel_Then_BothActionsAffectTheFish', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 4022418577);
  await cast(page, hasTouch);
  await activeTime(page, 10000);
  // When
  const movement = await combinedFightInputs(page, hasTouch, 1625, 250, 100);
  // Then
  // In a rightward run: 15 counter-steered reeling steps at -4 distance,
  // followed by 6 neutral reeling steps at -2 distance.
  expect(movement).toEqual({
    steered: -60,
    released: -12,
  });
});

test('Given_AMissedFirstBite_When_RecastingAndStrikingTheSecond_Then_OnlyTheSecondCatchAppears', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 0);
  await cast(page, hasTouch);
  await activeTime(page, 11000);
  await page.getByText('Missed the bite. Cast again.').waitFor();
  // When
  await cast(page, hasTouch);
  await activeTime(page, 9250);
  await strike(page, hasTouch);
  // Then
  await expect(page.locator('#catch-result')).toHaveText(
    'Roach · 18.8 cm · 0.238 kg · New record!',
  );
});

test('Given_ANearExpiryBite_When_WebGLIsLostAndRestored_Then_TheBiteRemainsCatchable', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 0);
  await cast(page, hasTouch);
  await activeTime(page, 10250);
  await page.getByRole('button', { name: 'Strike the bite' }).waitFor();
  const extension = await page.locator('canvas').evaluateHandle((element) => {
    const loss = (element as HTMLCanvasElement)
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context');
    if (!loss) throw new Error('Browser does not support context recovery testing');
    return loss;
  });
  // When
  await extension.evaluate((loss) => loss.loseContext());
  await page.getByText('Restoring graphics…').waitFor();
  await page.clock.fastForward(60000);
  await extension.evaluate((loss) => loss.restoreContext());
  await page.clock.runFor(100);
  await page.getByText('Scene ready').waitFor();
  await strike(page, hasTouch);
  await extension.dispose();
  // Then
  await expect(page.locator('#catch-result')).toHaveText(
    'Roach · 28.4 cm · 0.463 kg · New record!',
  );
});

test('Given_AHookedLargeFish_When_ReelingThroughItsRun_Then_TheLineBreaks', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 4022418577);
  await cast(page, hasTouch);
  await activeTime(page, 10000);
  await strike(page, hasTouch);
  // When
  const handle = await hold(page, page.getByRole('button', { name: 'Hold to reel' }), hasTouch);
  await activeTime(page, 3000);
  await handle.release();
  // Then
  await expect(page.locator('#fishing-status')).toHaveText('Line broke. Cast again.');
});

test('Given_AHookedLargeFish_When_LeavingTheLineSlack_Then_TheFishEscapes', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 4022418577);
  await cast(page, hasTouch);
  await activeTime(page, 10000);
  await strike(page, hasTouch);
  // When
  await activeTime(page, 3000);
  // Then
  await expect(page.locator('#fishing-status')).toHaveText('Fish escaped. Cast again.');
});

test('Given_AHookedLargeFish_When_ReelingDuringRestsAndCounterSteeringDuringRuns_Then_TheFishLands', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 4022418577);
  await cast(page, hasTouch);
  await activeTime(page, 10000);
  await strike(page, hasTouch);
  // When
  await playControlledFight(page, 60, 250);
  // Then
  await expect(page.locator('#catch-result')).toHaveText(
    'Brown trout · 57.1 cm · 2.762 kg · New record!',
  );
});

test('Given_AHookedFish_When_InspectingActiveControlsAndGraphicsSettings_Then_TheyAreAccessibleAndInsideTheViewport', async ({
  page,
  hasTouch,
}) => {
  // Given
  await openGame(page, 4022418577);
  await cast(page, hasTouch);
  await activeTime(page, 10000);
  await strike(page, hasTouch);
  // When
  const controls = await page.locator('#fight-controls button').evaluateAll((buttons) =>
    buttons.every((button) => {
      const rect = button.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return (
        rect.width >= 44 &&
        rect.height >= 44 &&
        rect.x >= 0 &&
        rect.y >= 0 &&
        rect.right <= innerWidth &&
        rect.bottom <= innerHeight &&
        button.contains(hit)
      );
    }),
  );
  await page.getByText('Settings', { exact: true }).click();
  const settings = await page.locator('.settings-panel').evaluate((panel) => {
    const rect = panel.getBoundingClientRect();
    return rect.x >= 0 && rect.y >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
  });
  await page.clock.resume();
  const { violations } = await new AxeBuilder({ page }).analyze();
  // Then
  expect({ controls, settings, violations: violations.map((violation) => violation.id) }).toEqual({
    controls: true,
    settings: true,
    violations: [],
  });
});
