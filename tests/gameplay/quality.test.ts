import { expect, test } from 'vitest';
import {
  automaticPreset,
  createAdaptiveResolution,
  qualityProfile,
  renderRatio,
} from '../../src/environment/quality';

test('Given_DifferentDeviceCapabilities_When_ChoosingAutomaticQuality_Then_ThePresetIsConservative', () => {
  // Given
  const devices = [
    { width: 390, height: 844 },
    { width: 1280, height: 720, cores: 4, memory: 8 },
    { width: 1280, height: 720, cores: 8, memory: 4 },
    { width: 390, height: 844, cores: 12, memory: 12 },
    { width: 1280, height: 720, cores: 8, memory: 8 },
  ];
  // When
  const presets = devices.map(automaticPreset);
  // Then
  expect(presets).toEqual(['medium', 'low', 'low', 'medium', 'high']);
});

test('Given_TheFourProfiles_When_SelectingEachPreset_Then_AllEffectiveSettingsAreDefined', () => {
  // Given
  const presets = ['low', 'medium', 'high', 'ultra'] as const;
  // When
  const actual = presets.map(qualityProfile);
  // Then
  expect(actual).toEqual([
    { shadows: 'off', reflections: 'off', vegetation: 'low', water: 'low', pixelRatio: 0.75 },
    { shadows: 'off', reflections: 'low', vegetation: 'medium', water: 'medium', pixelRatio: 1 },
    { shadows: 'soft', reflections: 'high', vegetation: 'high', water: 'medium', pixelRatio: 1.25 },
    { shadows: 'high', reflections: 'high', vegetation: 'high', water: 'high', pixelRatio: 1.5 },
  ]);
});

function windowOfFrames(
  controller: ReturnType<typeof createAdaptiveResolution>,
  duration: number,
  windows: number,
) {
  for (let i = 0; i < windows * 12; i++) controller.sample(duration);
  return controller.scale();
}

test('Given_SustainedSlowFrames_When_AdaptingResolution_Then_TheScaleDecreasesWithinBounds', () => {
  // Given
  const controller = createAdaptiveResolution();
  // When
  const scales = [
    windowOfFrames(controller, 35, 1),
    windowOfFrames(controller, 35, 1),
    windowOfFrames(controller, 35, 30),
  ];
  // Then
  expect(scales).toEqual([1, 0.9, 0.5]);
});

test('Given_AReducedScale_When_RecoveryPersists_Then_ResolutionIncreasesGraduallyAndStopsAtCeiling', () => {
  // Given
  const controller = createAdaptiveResolution();
  windowOfFrames(controller, 35, 2);
  // When
  const scales = [
    windowOfFrames(controller, 16, 2),
    windowOfFrames(controller, 16, 2),
    windowOfFrames(controller, 16, 1),
    windowOfFrames(controller, 16, 20),
  ];
  // Then
  expect(scales).toEqual([0.9, 0.9, 0.95, 1]);
});

test('Given_FluctuatingFrameTimes_When_NoWindowIsSustained_Then_ResolutionRemainsStable', () => {
  // Given
  const controller = createAdaptiveResolution();
  // When
  const scales = Array.from({ length: 20 }, (_, i) =>
    windowOfFrames(controller, i % 2 ? 16 : 28, 1),
  );
  // Then
  expect(scales).toEqual(Array<number>(20).fill(1));
});

test('Given_PendingSlowSamples_When_VisibilityInterruptsTheLoop_Then_TheNextWindowDoesNotCauseAnEarlyDrop', () => {
  // Given
  const controller = createAdaptiveResolution();
  windowOfFrames(controller, 30, 1);
  // When
  controller.interrupt();
  const scale = windowOfFrames(controller, 30, 1);
  // Then
  expect(scale).toBe(1);
});

test('Given_ManualUltraQuality_When_ChangingAdaptiveAndBatteryOptions_Then_TheEffectiveRatioIsBounded', () => {
  // Given
  const cases = [
    { dpr: 3, scale: 1, battery: false },
    { dpr: 3, scale: 0.6, battery: false },
    { dpr: 3, scale: 0.1, battery: false },
    { dpr: 3, scale: 2, battery: false },
    { dpr: 3, scale: 1, battery: true },
    { dpr: 1, scale: 1, battery: false },
  ];
  // When
  const ratios = cases.map(({ dpr, scale, battery }) =>
    Number(renderRatio('ultra', dpr, scale, battery).toFixed(2)),
  );
  // Then
  expect(ratios).toEqual([1.5, 0.9, 0.75, 1.5, 0.75, 1]);
});

test('Given_AThirtyFpsBatteryTarget_When_FramesMeetThatTarget_Then_AdaptiveResolutionDoesNotDecrease', () => {
  // Given
  const controller = createAdaptiveResolution();
  // When
  for (let i = 0; i < 120; i++) controller.sample(1000 / 30, 1000 / 30);
  // Then
  expect(controller.scale()).toBe(1);
});
