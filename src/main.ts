import './style.css';
import { createActiveLoop } from './environment/active-loop';
import { createAmbience, type AmbienceStatus } from './environment/ambience';
import { daylightAt, fixedPreviewTime } from './environment/day';
import { createLakeAudio } from './environment/lake-audio';
import { createGreenwood } from './render/greenwood';

const canvas = document.querySelector('canvas')!;
const output = document.querySelector('output')!;
const details = document.querySelector<HTMLButtonElement>('#details-button')!;
const time = document.querySelector<HTMLElement>('#preview-time')!;
const settings = document.querySelector<HTMLDetailsElement>('#settings')!;
const reduced = document.querySelector<HTMLInputElement>('#reduced-motion')!;
const audioButton = document.querySelector<HTMLButtonElement>('#ambience-button')!;
const audioStatus = document.querySelector<HTMLElement>('#ambience-status')!;
const volume = document.querySelector<HTMLInputElement>('#ambient-volume')!;
const muted = document.querySelector<HTMLInputElement>('#ambient-muted')!;

const audioLabels: Record<AmbienceStatus, string> = {
  off: 'Sound off',
  starting: 'Starting sound…',
  playing: 'Sound enabled',
  paused: 'Sound paused',
  unavailable: 'Sound unavailable. Try again.',
};

function start() {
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

  function render(seconds: number) {
    if (!active()) return;
    const previewSeconds = fixedTime ?? seconds;
    const result = lake.draw(previewSeconds, reduced.checked);
    if (!result) return;
    const status = showDetails
      ? `${result.calls} draw calls · ${result.triangles} triangles`
      : 'Scene ready';
    if (output.value !== status) output.value = status;
    if (showDetails) {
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
  );

  function syncActivity() {
    ambience.setActive(active());
    if (active()) {
      frames.renderNow();
      frames.resume();
    } else frames.pause();
  }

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

  const observer = new ResizeObserver(() => frames.renderNow());
  observer.observe(canvas);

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
      }
    },
    { signal },
  );

  details.hidden = false;
  settings.hidden = false;
  details.addEventListener(
    'click',
    () => {
      showDetails = !showDetails;
      details.textContent = showDetails ? 'Hide details' : 'Show details';
      time.hidden = !showDetails;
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
  syncActivity();
}

try {
  start();
} catch {
  output.value = 'Unable to load the scene. Please check WebGL 2 support.';
}
