import './style.css';
import { createActiveLoop } from './environment/active-loop';
import { createAmbience, type AmbienceStatus } from './environment/ambience';
import { daylightAt, fixedPreviewTime } from './environment/day';
import { bindQualityControls } from './environment/quality-controls';
import { createLakeAudio } from './environment/lake-audio';
import { createGreenwood } from './render/greenwood';
import { createAutosave, prepareRestoredSession } from './gameplay/autosave';
import { bindFishingControls } from './gameplay/controls';
import { bindJournal } from './gameplay/journal';
import { openPlayerStore, SaveConflictError } from './gameplay/player-store';
import { createFishingRuntime } from './gameplay/runtime';
import { createPlayerSession, replayPlayerSession } from './sim/player-session';

const canvas = document.querySelector('canvas')!;
const output = document.querySelector('output')!;
const details = document.querySelector<HTMLButtonElement>('#details-button')!;
const time = document.querySelector<HTMLElement>('#preview-time')!;
const resources = document.querySelector<HTMLElement>('#render-resources')!;
const settings = document.querySelector<HTMLDetailsElement>('#settings')!;
const reduced = document.querySelector<HTMLInputElement>('#reduced-motion')!;
const audioButton = document.querySelector<HTMLButtonElement>('#ambience-button')!;
const audioStatus = document.querySelector<HTMLElement>('#ambience-status')!;
const volume = document.querySelector<HTMLInputElement>('#ambient-volume')!;
const muted = document.querySelector<HTMLInputElement>('#ambient-muted')!;
const buildRevision = document.querySelector<HTMLElement>('#build-revision')!;
const revision = String(import.meta.env.VITE_BUILD_REVISION ?? 'local');
buildRevision.textContent = `Build ${revision.slice(0, 12)}`;
buildRevision.title = revision;
const saveStatus = document.querySelector<HTMLElement>('#save-status')!;
const journalSaveNote = document.querySelector<HTMLElement>('#journal-save-note')!;

const audioLabels: Record<AmbienceStatus, string> = {
  off: 'Sound off',
  starting: 'Starting sound…',
  playing: 'Sound enabled',
  paused: 'Sound paused',
  unavailable: 'Sound unavailable. Try again.',
};

async function start() {
  const lake = createGreenwood(canvas);
  const controller = new AbortController();
  const { signal } = controller;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const fixedTime = fixedPreviewTime(location.search);
  reduced.checked = preference.matches;
  let manuallyReduced = false;
  let showDetails = false;
  let lost = false;
  let pageHidden = false;
  let audioEnabled = false;

  function active() {
    return !document.hidden && !pageHidden && !lost;
  }

  const ambience = createAmbience(
    createLakeAudio,
    (status, enabled) => {
      audioEnabled = enabled;
      audioButton.textContent = enabled ? 'Disable ambience' : 'Enable ambience';
      audioStatus.textContent = audioLabels[status];
    },
    active(),
  );

  const quality = bindQualityControls(() => {
    lake.setQuality(quality.visual());
    frames.renderNow();
  }, signal);
  lake.setQuality(quality.visual());

  function render(seconds: number, frameMs: number) {
    if (!active()) return;
    const previewSeconds = fixedTime ?? seconds;
    quality.sample(frameMs);
    const result = lake.draw(previewSeconds, reduced.checked, quality.ratio());
    if (!result) return;
    const status = showDetails
      ? `${result.calls} draw calls · ${result.triangles} triangles`
      : 'Scene ready';
    if (output.value !== status) output.value = status;
    if (showDetails) {
      const usage = `${result.geometries} geometries · ${result.textures} textures · ${result.programs} programs`;
      if (resources.textContent !== usage) resources.textContent = usage;
      const phase = daylightAt(previewSeconds);
      const minutes = Math.floor(phase.second / 60);
      const remainder = Math.floor(phase.second % 60);
      const label = `${fixedTime === undefined ? 'Lake' : 'Fixed preview'} · ${phase.from} ${minutes}:${String(remainder).padStart(2, '0')}`;
      if (time.textContent !== label) time.textContent = label;
    }
  }

  const frames = createActiveLoop(
    { request: requestAnimationFrame.bind(window), cancel: cancelAnimationFrame.bind(window) },
    render,
    quality.frameInterval,
  );

  let store: Awaited<ReturnType<typeof openPlayerStore>> | undefined;
  let ready = false;
  const observer = new ResizeObserver(() => {
    if (ready) frames.renderNow();
  });
  observer.observe(canvas);

  // Record lifecycle changes as soon as graphics exist, including while the
  // asynchronous save load is pending. Only start the loops once initialized.
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      lost = true;
      output.value = 'Restoring graphics…';
      syncActivity();
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      lost = false;
      lake.invalidateSize();
      syncActivity();
    },
    { signal },
  );
  document.addEventListener('visibilitychange', syncActivity, { signal });
  window.addEventListener(
    'pageshow',
    () => {
      pageHidden = false;
      syncActivity();
    },
    { signal },
  );

  window.addEventListener(
    'pagehide',
    (event) => {
      pageHidden = true;
      syncActivity();
      if (!event.persisted) {
        controller.abort();
        observer.disconnect();
        ambience.dispose();
        lake.dispose();
        store?.close();
      }
    },
    { signal },
  );

  let initial = createPlayerSession(crypto.getRandomValues(new Uint32Array(1))[0]!);
  let recoveryPrefix = '';
  let recoveryWarning = false;
  function showSave(message: string) {
    const warning = recoveryWarning ? ' Pending catch recovery needs attention.' : '';
    const text = recoveryPrefix + message + warning;
    if (saveStatus.textContent !== text) saveStatus.textContent = text;
    if (journalSaveNote.textContent !== text) journalSaveNote.textContent = text;
  }
  let recoveryStorage: Storage | undefined;
  try {
    recoveryStorage = localStorage;
  } catch {
    // IndexedDB remains usable even when synchronous recovery storage is not.
  }
  try {
    store = await openPlayerStore(indexedDB, recoveryStorage, () =>
      showSave('Saving progress… Immediate catch recovery unavailable; keep this page open.'),
    );
    if (signal.aborted) {
      store.close();
      return;
    }
    const loaded = await store.load();
    if (loaded.session) initial = prepareRestoredSession(loaded.session);
    recoveryPrefix =
      loaded.source === 'backup'
        ? 'Backup restored. '
        : loaded.source === 'pending'
          ? 'Pending catch restored. '
          : '';
    recoveryWarning = loaded.warning;
  } catch {
    store?.close();
    store = undefined;
    if (!signal.aborted)
      showSave('Save unavailable. Existing data is untouched; new progress is not stored.');
  }
  if (signal.aborted) return;
  initial = replayPlayerSession(initial, [{ type: 'pause' }]).session;
  const autosave = store
    ? createAutosave(store.save, (status, error) => {
        switch (status) {
          case 'saving':
            showSave('Saving progress…');
            break;
          case 'saved':
            showSave('Last checkpoint saved on this device.');
            break;
          case 'failed':
            showSave(
              error instanceof SaveConflictError
                ? 'Another tab saved newer progress. Reopen the game; this tab cannot save.'
                : 'Progress could not be saved. Keep this page open.',
            );
            break;
        }
      })
    : undefined;
  const scheduler = {
    request: requestAnimationFrame.bind(window),
    cancel: cancelAnimationFrame.bind(window),
    now: performance.now.bind(performance),
  };
  const fishing = createFishingRuntime(initial, scheduler, (update) => {
    fishingControls.render(update.session);
    journal.render(update.session);
    autosave?.update(update.session);
  });
  const fishingControls = bindFishingControls(fishing.command, signal);
  const journal = bindJournal(syncActivity, signal);
  fishingControls.render(initial);
  journal.render(initial);
  if (!active()) autosave?.update(initial);

  function syncActivity() {
    if (!ready) return;
    ambience.setActive(active());
    if (active()) {
      frames.renderNow();
      frames.resume();
    } else {
      frames.pause();
      quality.interrupt();
    }
    if (active() && !journal.isOpen()) fishing.resume();
    else {
      fishingControls.releaseAll();
      fishing.pause();
    }
  }

  details.hidden = false;
  settings.hidden = false;
  details.addEventListener(
    'click',
    () => {
      showDetails = !showDetails;
      details.textContent = showDetails ? 'Hide details' : 'Show details';
      time.hidden = !showDetails;
      resources.hidden = !showDetails;
      frames.renderNow();
    },
    { signal },
  );

  preference.addEventListener(
    'change',
    (event) => {
      if (manuallyReduced) return;
      reduced.checked = event.matches;
      frames.renderNow();
    },
    { signal },
  );
  reduced.addEventListener(
    'change',
    () => {
      manuallyReduced = true;
      frames.renderNow();
    },
    { signal },
  );

  audioButton.addEventListener('click', () => ambience.setEnabled(!audioEnabled), { signal });
  volume.addEventListener('input', () => ambience.setVolume(volume.valueAsNumber / 100), {
    signal,
  });
  muted.addEventListener('change', () => ambience.setMuted(muted.checked), { signal });
  ready = true;
  syncActivity();
}

void start().catch(() => {
  output.value = 'Unable to load the scene. Please check WebGL 2 support.';
});
