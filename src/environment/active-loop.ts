type Scheduler = {
  request: (callback: (timestamp: number) => void) => number;
  cancel: (id: number) => void;
};

// Owns active elapsed time and one scheduled frame. Browser visibility and graphics
// events stop this clock explicitly, independently of the fishing simulation.
export function createActiveLoop(
  scheduler: Scheduler,
  draw: (activeSeconds: number, frameMs: number) => void,
) {
  let running = false;
  let generation = 0;
  let pending: number | undefined;
  let previous: number | undefined;
  let elapsed = 0;

  function schedule() {
    const currentGeneration = generation;
    pending = scheduler.request((timestamp) => {
      if (!running || generation !== currentGeneration) return;
      pending = undefined;
      const delta = previous === undefined ? 0 : Math.max(0, timestamp - previous);
      previous = timestamp;
      elapsed += delta;
      draw(elapsed / 1000, delta);
      if (running && generation === currentGeneration && pending === undefined) schedule();
    });
  }

  function resume() {
    if (running) return;
    running = true;
    previous = undefined;
    schedule();
  }

  function pause() {
    if (!running) return;
    running = false;
    generation++;
    if (pending !== undefined) scheduler.cancel(pending);
    pending = undefined;
    previous = undefined;
  }

  function renderNow() {
    draw(elapsed / 1000, 0);
  }

  return { resume, pause, renderNow, seconds: () => elapsed / 1000 };
}
