import { createActiveLoop } from '../environment/active-loop';
import type { FishingCommand } from '../sim/fishing';
import { replayPlayerSession, type PlayerSession } from '../sim/player-session';

const stepsPerSecond = 60;
const maximumFrameMs = 250;

type Scheduler = Parameters<typeof createActiveLoop>[0] & {
  now: () => number;
};
type SessionUpdate = ReturnType<typeof replayPlayerSession>;

export function createFishingRuntime(
  initial: PlayerSession,
  scheduler: Scheduler,
  changed: (update: SessionUpdate) => void,
) {
  let session = initial;
  let active = false;
  let fraction = 0;
  let previous = 0;

  function apply(commands: readonly FishingCommand[]) {
    const result = replayPlayerSession(session, commands);
    session = result.session;
    changed(result);
  }

  function elapsedSteps(): FishingCommand[] {
    // Sample a single monotonic clock for frames, inputs and lifecycle events.
    // A slow render must not extend a bite window or shorten a cast charge.
    const now = Math.max(previous, scheduler.now());
    const elapsed = now - previous;
    previous = now;
    const total = fraction + (Math.min(elapsed, maximumFrameMs) * stepsPerSecond) / 1000;
    const count = Math.floor(total + 1e-9);
    fraction = Math.max(0, total - count);
    return Array.from({ length: count }, () => ({ type: 'step' }));
  }

  const frames = createActiveLoop(scheduler, () => {
    if (!active) return;
    const steps = elapsedSteps();
    if (steps.length > 0) apply(steps);
  });

  function resume() {
    if (active) return;
    active = true;
    previous = scheduler.now();
    apply([{ type: 'resume' }]);
    // A synchronous UI listener may pause in response to the resume update.
    if (active) frames.resume();
  }

  function pause() {
    if (!active) return;
    active = false;
    frames.pause();
    apply([...elapsedSteps(), { type: 'pause' }]);
  }

  function command(command: FishingCommand) {
    if (!active || command.type === 'step' || command.type === 'pause' || command.type === 'resume')
      return;
    apply([...elapsedSteps(), command]);
  }

  return { resume, pause, command, session: () => session };
}
