import {
  automaticPreset,
  createAdaptiveResolution,
  qualityProfile,
  renderRatio,
  type Detail,
  type Preset,
  type Reflection,
  type Shadow,
  type VisualQuality,
} from './quality';

export function bindQualityControls(changed: () => void, signal: AbortSignal) {
  const preset = document.querySelector<HTMLSelectElement>('#quality-preset')!;
  const shadows = document.querySelector<HTMLSelectElement>('#shadows')!;
  const reflections = document.querySelector<HTMLSelectElement>('#reflections')!;
  const vegetation = document.querySelector<HTMLSelectElement>('#vegetation')!;
  const water = document.querySelector<HTMLSelectElement>('#water-detail')!;
  const adaptive = document.querySelector<HTMLInputElement>('#adaptive-resolution')!;
  const battery = document.querySelector<HTMLInputElement>('#battery-saving')!;
  const status = document.querySelector<HTMLElement>('#quality-status')!;
  const resolution = createAdaptiveResolution();
  let selected = automatic();

  function automatic() {
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return automaticPreset({
      cores: navigator.hardwareConcurrency,
      ...(memory === undefined ? {} : { memory }),
      width: innerWidth,
      height: innerHeight,
    });
  }

  function chooseProfile() {
    selected = preset.value === 'auto' ? automatic() : (preset.value as Preset);
    const profile = qualityProfile(selected);
    shadows.value = profile.shadows;
    reflections.value = profile.reflections;
    vegetation.value = profile.vegetation;
    water.value = profile.water;
    resolution.reset();
  }

  function visual(): VisualQuality {
    return {
      shadows: shadows.value as Shadow,
      reflections: reflections.value as Reflection,
      vegetation: vegetation.value as Detail,
      water: water.value as Detail,
    };
  }

  function ratio() {
    return renderRatio(
      selected,
      devicePixelRatio,
      adaptive.checked ? resolution.scale() : 1,
      battery.checked,
    );
  }

  function refreshStatus() {
    const label = selected[0]!.toUpperCase() + selected.slice(1);
    const profile = qualityProfile(selected);
    const current = visual();
    const custom =
      current.shadows !== profile.shadows ||
      current.reflections !== profile.reflections ||
      current.vegetation !== profile.vegetation ||
      current.water !== profile.water;
    const value = `${label}${custom ? ' · custom details' : ''} · ${ratio().toFixed(2)}× pixel ratio`;
    if (status.textContent !== value) status.textContent = value;
  }

  function sample(frameMs: number) {
    if (adaptive.checked) resolution.sample(frameMs, battery.checked ? 1000 / 30 : 1000 / 60);
    refreshStatus();
  }

  chooseProfile();
  refreshStatus();
  preset.addEventListener(
    'change',
    () => {
      chooseProfile();
      refreshStatus();
      changed();
    },
    { signal },
  );
  for (const control of [shadows, reflections, vegetation, water]) {
    control.addEventListener(
      'change',
      () => {
        refreshStatus();
        changed();
      },
      { signal },
    );
  }
  for (const control of [adaptive, battery]) {
    control.addEventListener(
      'change',
      () => {
        resolution.reset();
        refreshStatus();
        changed();
      },
      { signal },
    );
  }

  return {
    visual,
    ratio,
    sample,
    interrupt: resolution.interrupt,
    frameInterval: () => (battery.checked ? 1000 / 30 : 0),
  };
}
