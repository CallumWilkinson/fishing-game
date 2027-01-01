export type AmbienceGraph = {
  resume: () => Promise<void>;
  suspend: () => Promise<void>;
  close: () => Promise<void>;
  setGain: (gain: number) => void;
};
export type AmbienceStatus = 'off' | 'starting' | 'playing' | 'paused' | 'unavailable';

export function createAmbience(
  makeGraph: () => AmbienceGraph,
  report: (status: AmbienceStatus, enabled: boolean) => void,
  initiallyActive: boolean,
) {
  let graph: AmbienceGraph | undefined;
  let active = initiallyActive;
  let enabled = false;
  let muted = false;
  let volume = 0.55;
  let disposed = false;
  let revision = 0;

  function shouldPlay() {
    return enabled && active && !disposed;
  }

  function updateGain() {
    graph?.setGain(shouldPlay() && !muted ? volume : 0);
  }

  function reconcile() {
    if (!graph || disposed) return;
    const target = shouldPlay();
    const operation = ++revision;
    const currentGraph = graph;
    updateGain();
    report(target ? 'starting' : enabled ? 'paused' : 'off', enabled);
    const result = target ? graph.resume() : graph.suspend();

    // An older asynchronous command may complete after a visibility change.
    // Never restore gain for an obsolete command; reassert the latest target.
    result.then(
      () => {
        if (disposed || graph !== currentGraph) return;
        if (operation !== revision) {
          if (target !== shouldPlay()) reconcile();
          return;
        }
        report(target ? 'playing' : enabled ? 'paused' : 'off', enabled);
      },
      () => {
        if (operation !== revision || disposed || graph !== currentGraph) return;
        enabled = false;
        updateGain();
        graph = undefined;
        currentGraph.close().catch(() => {});
        report('unavailable', false);
      },
    );
  }

  function setEnabled(value: boolean) {
    if (disposed || enabled === value) return;
    if (value && !graph) {
      try {
        // Called directly within the player's gesture, never automatically on load.
        graph = makeGraph();
      } catch {
        report('unavailable', false);
        return;
      }
    }
    enabled = value;
    reconcile();
  }

  function setActive(value: boolean) {
    if (disposed || active === value) return;
    active = value;
    reconcile();
  }

  function setVolume(value: number) {
    if (!Number.isFinite(value)) return;
    volume = Math.min(1, Math.max(0, value));
    updateGain();
  }

  function setMuted(value: boolean) {
    muted = value;
    updateGain();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    revision++;
    updateGain();
    graph?.close().catch(() => {});
  }

  return { setEnabled, setActive, setVolume, setMuted, dispose };
}
