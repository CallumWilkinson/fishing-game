// Input timing is expressed in fixed simulation steps, independent of frame rate.
export type Clock = { readonly tick: number; readonly paused: boolean };
export type Command = 'pause' | 'resume' | 'step';

export function advance(clock: Clock, command: Command): Clock {
  if (command === 'step') {
    return clock.paused ? clock : { ...clock, tick: clock.tick + 1 };
  }
  return { ...clock, paused: command === 'pause' };
}
