import { advance, type Clock } from './clock';
import { advanceFight, startFight, type Fight, type Steering } from './fight';
import { nextRandom } from './random';

export const castChargeSteps = 60;
export const minimumBiteSteps = 5 * 60;
export const maximumBiteSteps = 20 * 60;
const randomRange = 2 ** 32;

export type Encounter = 'small' | 'large-common';

type Cast = {
  readonly id: number;
  readonly direction: number;
  // Distance is relative to a fully charged cast (0 to 1).
  readonly distance: number;
  readonly releasedAt: number;
};

type Catch = { readonly id: number; readonly encounter: Encounter };

type Attempt =
  | { readonly phase: 'idle' }
  | { readonly phase: 'casting'; readonly startedAt: number }
  | { readonly phase: 'waiting'; readonly cast: Cast; readonly biteAt: number }
  | { readonly phase: 'biting'; readonly cast: Cast; readonly expiresAt: number }
  | {
      readonly phase: 'fighting';
      readonly cast: Cast;
      readonly hookedAt: number;
      readonly fight: Fight;
    }
  | { readonly phase: 'missed' | 'caught' | 'line-break' | 'escape'; readonly cast: Cast };

export type FishingState = {
  readonly clock: Clock;
  readonly randomState: number;
  readonly encounter: Encounter;
  readonly strikeWindowSteps: number;
  readonly direction: number;
  readonly nextCastId: number;
  readonly attempt: Attempt;
  readonly catches: readonly Catch[];
};

type FishingInput =
  | { readonly type: 'aim'; readonly direction: number }
  | { readonly type: 'start-cast' | 'release' | 'strike' | 'pause' | 'resume' }
  | { readonly type: 'reel'; readonly held: boolean }
  | { readonly type: 'steer'; readonly direction: Steering };

export type FishingCommand = FishingInput | { readonly type: 'step' };

type FishingEvent =
  | { readonly type: 'cast'; readonly tick: number; readonly cast: Cast }
  | {
      readonly type: 'bite' | 'miss' | 'hooked' | 'line-break' | 'escape';
      readonly tick: number;
      readonly castId: number;
    }
  | {
      readonly type: 'movement';
      readonly tick: number;
      readonly castId: number;
      readonly running: boolean;
      readonly direction: number;
    }
  | { readonly type: 'catch'; readonly tick: number; readonly catch: Catch };

type RecordedInput = { readonly tick: number; readonly input: FishingInput };

type Replay = {
  readonly state: FishingState;
  readonly events: readonly FishingEvent[];
  readonly inputs: readonly RecordedInput[];
};

export function createFishing(
  seed: number,
  encounter: Encounter,
  strikeWindowSteps = 120,
): FishingState {
  if (
    !Number.isSafeInteger(strikeWindowSteps) ||
    strikeWindowSteps <= 0 ||
    strikeWindowSteps > Number.MAX_SAFE_INTEGER - maximumBiteSteps - 1
  ) {
    throw new RangeError(
      'The strike window must be a positive whole number of steps with room for bite timing.',
    );
  }
  return {
    clock: { tick: 0, paused: false },
    randomState: seed >>> 0,
    encounter,
    strikeWindowSteps,
    direction: 0,
    nextCastId: 1,
    attempt: { phase: 'idle' },
    catches: [],
  };
}

export function canStartCast(state: FishingState): boolean {
  const { attempt } = state;
  return (
    !state.clock.paused &&
    (attempt.phase === 'idle' ||
      attempt.phase === 'caught' ||
      attempt.phase === 'missed' ||
      attempt.phase === 'line-break' ||
      attempt.phase === 'escape')
  );
}

export function biteDelaySteps(randomState: number): number {
  return (
    minimumBiteSteps +
    Math.floor((randomState / randomRange) * (maximumBiteSteps - minimumBiteSteps + 1))
  );
}

function release(state: FishingState, startedAt: number, events: FishingEvent[]): FishingState {
  const tick = state.clock.tick;
  const cast: Cast = {
    id: state.nextCastId,
    direction: state.direction,
    distance: Math.min((tick - startedAt) / castChargeSteps, 1),
    releasedAt: tick,
  };
  // A 32-bit linear congruential generator draws exactly once per release.
  const randomState = nextRandom(state.randomState);
  const biteSteps = biteDelaySteps(randomState);
  events.push({ type: 'cast', tick, cast });
  return {
    ...state,
    randomState,
    nextCastId: state.nextCastId + 1,
    attempt: { phase: 'waiting', cast, biteAt: tick + biteSteps },
  };
}

function step(state: FishingState, events: FishingEvent[]): FishingState {
  const clock = advance(state.clock, 'step');
  const { attempt } = state;
  if (attempt.phase === 'waiting' && clock.tick === attempt.biteAt) {
    events.push({ type: 'bite', tick: clock.tick, castId: attempt.cast.id });
    return {
      ...state,
      clock,
      attempt: {
        phase: 'biting',
        cast: attempt.cast,
        expiresAt: clock.tick + state.strikeWindowSteps,
      },
    };
  }
  if (attempt.phase === 'biting' && clock.tick === attempt.expiresAt) {
    events.push({ type: 'miss', tick: clock.tick, castId: attempt.cast.id });
    return { ...state, clock, attempt: { phase: 'missed', cast: attempt.cast } };
  }
  if (attempt.phase === 'fighting') {
    return fightStep({ ...state, clock }, attempt, events);
  }
  return { ...state, clock };
}

function land(state: FishingState, cast: Cast, events: FishingEvent[]): FishingState {
  const landed: Catch = { id: cast.id, encounter: state.encounter };
  events.push({ type: 'catch', tick: state.clock.tick, catch: landed });
  return { ...state, attempt: { phase: 'caught', cast }, catches: [...state.catches, landed] };
}

function fightStep(
  state: FishingState,
  attempt: Extract<Attempt, { phase: 'fighting' }>,
  events: FishingEvent[],
): FishingState {
  const result = advanceFight(attempt.fight, state.randomState);
  const next = { ...state, randomState: result.randomState };
  const tick = state.clock.tick;
  const cast = attempt.cast;
  if (result.outcome === 'caught') return land(next, cast, events);
  if (result.outcome) {
    events.push({ type: result.outcome, tick, castId: cast.id });
    return { ...next, attempt: { phase: result.outcome, cast } };
  }
  if (result.changedMovement) {
    events.push({
      type: 'movement',
      tick,
      castId: cast.id,
      running: result.fight.running,
      direction: result.fight.direction,
    });
  }
  return { ...next, attempt: { ...attempt, fight: result.fight } };
}

function strike(state: FishingState, cast: Cast, events: FishingEvent[]): FishingState {
  const tick = state.clock.tick;
  if (state.encounter === 'large-common') {
    events.push({ type: 'hooked', tick, castId: cast.id });
    const { fight, randomState } = startFight(state.randomState);
    return { ...state, randomState, attempt: { phase: 'fighting', cast, hookedAt: tick, fight } };
  }
  return land(state, cast, events);
}

function apply(state: FishingState, command: FishingCommand, events: FishingEvent[]): FishingState {
  if (command.type === 'pause' || command.type === 'resume') {
    return { ...state, clock: advance(state.clock, command.type) };
  }
  if (state.clock.paused) return state;
  const { attempt } = state;
  switch (command.type) {
    case 'step':
      return step(state, events);
    case 'aim':
      return canStartCast(state) || attempt.phase === 'casting'
        ? { ...state, direction: command.direction }
        : state;
    case 'start-cast':
      return canStartCast(state)
        ? { ...state, attempt: { phase: 'casting', startedAt: state.clock.tick } }
        : state;
    case 'release':
      return attempt.phase === 'casting' ? release(state, attempt.startedAt, events) : state;
    case 'strike':
      return attempt.phase === 'biting' ? strike(state, attempt.cast, events) : state;
    case 'reel':
      return attempt.phase === 'fighting'
        ? { ...state, attempt: { ...attempt, fight: { ...attempt.fight, reeling: command.held } } }
        : state;
    case 'steer':
      return attempt.phase === 'fighting'
        ? {
            ...state,
            attempt: { ...attempt, fight: { ...attempt.fight, steering: command.direction } },
          }
        : state;
  }
}

// Commands are ordered, not grouped by timestamp: all actions at a tick retain
// their original order. A caller can replay this sequence in any batch sizes.
export function replayFishing(initial: FishingState, commands: readonly FishingCommand[]): Replay {
  let state = initial;
  const events: FishingEvent[] = [];
  const inputs: RecordedInput[] = [];
  for (const command of commands) {
    if (command.type !== 'step') inputs.push({ tick: state.clock.tick, input: { ...command } });
    state = apply(state, command, events);
  }
  return { state, events, inputs };
}
