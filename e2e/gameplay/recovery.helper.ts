import { createFishingCheckpoint, parseFishingCheckpoint } from '../../src/fishing-checkpoint';
import { createLake } from '../../src/render/lake';
import {
  createFishing,
  replayFishing,
  type Encounter,
  type FishingCommand,
  type FishingState,
} from '../../src/sim/fishing';

// Test-only entry point mounted by the existing IndexedDB recovery fixture.
// It uses a separate slot and never changes the production save format.
export function installFishingFixture(
  read: (slot: string) => Promise<unknown>,
  write: (slot: string, value: unknown, interrupt: boolean) => Promise<void>,
) {
  const slot = 'fishing-checkpoint';
  let state: FishingState | undefined;
  function current() {
    if (!state) throw new Error('Start or load a fishing attempt first');
    return state;
  }

  function start(seed: number, encounter: Encounter) {
    state = createFishing(seed, encounter);
    return state;
  }

  function dispatch(commands: FishingCommand[]) {
    const result = replayFishing(current(), commands);
    state = result.state;
    return result;
  }

  async function importCheckpoint(input: unknown, interrupt = false) {
    await write(slot, parseFishingCheckpoint(input), interrupt);
  }

  async function save(interrupt = false) {
    await importCheckpoint(createFishingCheckpoint(current()), interrupt);
  }

  async function load() {
    state = parseFishingCheckpoint(await read(slot)).state;
    return state;
  }

  function enableGraphics() {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    canvas.style.width = '320px';
    canvas.style.height = '240px';
    canvas.setAttribute('aria-label', 'Recovery test lake');
    const status = document.createElement('output');
    document.body.append(canvas, status);
    const draw = createLake(canvas);
    let resumeOnRestore = false;
    function render() {
      const result = draw();
      if (!result?.calls) throw new Error('Recovery test lake did not render');
      status.value = 'Fishing graphics ready';
    }
    canvas.addEventListener('webglcontextlost', () => {
      resumeOnRestore = !current().clock.paused;
      dispatch([{ type: 'pause' }]);
      status.value = 'Fishing graphics lost';
    });
    canvas.addEventListener('webglcontextrestored', () => {
      render();
      if (resumeOnRestore) dispatch([{ type: 'resume' }]);
    });
    render();
  }

  window.fishingFixture = { start, dispatch, save, load, importCheckpoint, enableGraphics };
}

declare global {
  interface Window {
    fishingFixture: {
      start: (seed: number, encounter: Encounter) => FishingState;
      dispatch: (commands: FishingCommand[]) => ReturnType<typeof replayFishing>;
      save: (interrupt?: boolean) => Promise<void>;
      load: () => Promise<FishingState>;
      importCheckpoint: (input: unknown, interrupt?: boolean) => Promise<void>;
      enableGraphics: () => void;
    };
  }
}
