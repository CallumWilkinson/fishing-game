import { expect, test } from 'vitest';
import { createAmbience, type AmbienceStatus } from '../../src/environment/ambience';

function fakeAmbience(resume: () => Promise<void> = () => Promise.resolve()) {
  const actions: (string | number)[] = [];
  const reports: { status: AmbienceStatus; enabled: boolean }[] = [];
  let created = 0;
  const ambience = createAmbience(
    () => {
      created++;
      return {
        resume: () => {
          actions.push('resume');
          return resume();
        },
        suspend: () => {
          actions.push('suspend');
          return Promise.resolve();
        },
        close: () => {
          actions.push('close');
          return Promise.resolve();
        },
        setGain: (value) => {
          actions.push(value);
        },
      };
    },
    (status, enabled) => reports.push({ status, enabled }),
    true,
  );
  return { ambience, actions, reports, creations: () => created };
}

test('Given_NoPlayerGesture_When_ChangingAudioPreferences_Then_NoAudioGraphIsCreated', () => {
  // Given
  const { ambience, creations } = fakeAmbience();
  // When
  ambience.setVolume(0.3);
  ambience.setMuted(true);
  ambience.setActive(false);
  ambience.setActive(true);
  // Then
  expect(creations()).toBe(0);
});

test('Given_EnabledAmbience_When_MutingAndAdjustingVolume_Then_GainFollowsTheControls', async () => {
  // Given
  const { ambience, actions } = fakeAmbience();
  ambience.setEnabled(true);
  await Promise.resolve();
  // When
  ambience.setVolume(0.4);
  ambience.setMuted(true);
  ambience.setVolume(0.8);
  ambience.setMuted(false);
  // Then
  expect(actions).toEqual([0.55, 'resume', 0.4, 0, 0, 0.8]);
});

test('Given_EnabledAmbience_When_HidingAndReturningRepeatedly_Then_OneGraphIsReused', async () => {
  // Given
  const { ambience, actions, creations, reports } = fakeAmbience();
  ambience.setEnabled(true);
  await Promise.resolve();
  // When
  for (let i = 0; i < 3; i++) {
    ambience.setActive(false);
    await Promise.resolve();
    ambience.setActive(true);
    await Promise.resolve();
  }
  // Then
  expect({
    graphs: creations(),
    resumes: actions.filter((action) => action === 'resume').length,
    suspends: actions.filter((action) => action === 'suspend').length,
    status: reports.at(-1),
  }).toEqual({ graphs: 1, resumes: 4, suspends: 3, status: { status: 'playing', enabled: true } });
});

test('Given_PendingResume_When_HiddenBeforeAudioStarts_Then_LateResumeCannotUnmute', async () => {
  // Given
  let complete: (() => void) | undefined;
  const { ambience, actions, reports } = fakeAmbience(
    () =>
      new Promise<void>((resolve) => {
        complete = resolve;
      }),
  );
  ambience.setEnabled(true);
  // When
  ambience.setActive(false);
  complete!();
  await Promise.resolve();
  await Promise.resolve();
  // Then
  expect({ actions, status: reports.at(-1) }).toEqual({
    actions: [0.55, 'resume', 0, 'suspend', 0, 'suspend'],
    status: { status: 'paused', enabled: true },
  });
});

test('Given_DeniedAudio_When_ActivatingAmbience_Then_TheControllerReportsUnavailableAndSilences', async () => {
  // Given
  const { ambience, actions, reports } = fakeAmbience(() => Promise.reject(new Error('Denied')));
  // When
  ambience.setEnabled(true);
  await Promise.resolve();
  // Then
  expect({ actions, status: reports.at(-1) }).toEqual({
    actions: [0.55, 'resume', 0, 'close'],
    status: { status: 'unavailable', enabled: false },
  });
});

test('Given_EnabledAmbience_When_DisposedRepeatedly_Then_GainIsSilencedAndGraphClosesOnce', async () => {
  // Given
  const { ambience, actions } = fakeAmbience();
  ambience.setEnabled(true);
  await Promise.resolve();
  // When
  ambience.dispose();
  ambience.dispose();
  ambience.setEnabled(true);
  // Then
  expect(actions).toEqual([0.55, 'resume', 0, 'close']);
});

test('Given_AFailedGraph_When_ThePlayerTriesAgain_Then_TheFailedGraphIsClosedAndReplaced', async () => {
  // Given
  let attempts = 0;
  const { ambience, actions, creations, reports } = fakeAmbience(() =>
    ++attempts === 1 ? Promise.reject(new Error('Denied')) : Promise.resolve(),
  );
  ambience.setEnabled(true);
  await Promise.resolve();
  // When
  ambience.setEnabled(true);
  await Promise.resolve();
  // Then
  expect({ actions, graphs: creations(), status: reports.at(-1) }).toEqual({
    actions: [0.55, 'resume', 0, 'close', 0.55, 'resume'],
    graphs: 2,
    status: { status: 'playing', enabled: true },
  });
});
