import { advance, type Clock } from '../src/sim/clock';

// A single synthetic encounter for interruption tests. No gameplay tuning or UI.
export type Session = {
  clock: Clock;
  phase: 'bite' | 'fight' | 'landed';
  remaining: number;
  fish: number;
  tension: number;
  stamina: number;
  coins: number;
  journal: number[];
};

export type Action = 'pause' | 'reload' | 'resume' | 'step' | 'hook' | 'release' | 'land';

export function encounter(seed: number): Session {
  return {
    clock: { tick: 0, paused: false },
    phase: 'bite',
    remaining: 5,
    fish: seed % 100,
    tension: 0,
    stamina: 20,
    coins: 10,
    journal: [],
  };
}

export function apply(state: Session, action: Action): Session {
  if (action === 'reload') return JSON.parse(JSON.stringify(state)) as Session;
  if (action === 'pause' || action === 'resume') {
    return { ...state, clock: advance(state.clock, action) };
  }
  if (state.clock.paused || state.phase === 'landed') return state;
  if (action === 'step') {
    const clock = advance(state.clock, 'step');
    return state.phase === 'bite'
      ? { ...state, clock, remaining: Math.max(0, state.remaining - 1) }
      : { ...state, clock, stamina: Math.max(0, state.stamina - 1), tension: state.tension + 1 };
  }
  if (action === 'hook' && state.phase === 'bite' && state.remaining > 0) {
    return { ...state, phase: 'fight' };
  }
  if (state.phase !== 'fight') return state;
  if (action === 'release') return { ...state, tension: Math.max(0, state.tension - 1) };
  if (action === 'land') {
    return {
      ...state,
      phase: 'landed',
      coins: state.coins + 7,
      journal: [...state.journal, state.fish],
    };
  }
  return state;
}
