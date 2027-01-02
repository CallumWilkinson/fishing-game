import {
  canStartCast,
  createFishing,
  replayFishing,
  type FishingCommand,
  type FishingState,
} from './fishing';
import { drawLakeFish, type LakeFish } from './lake-species';

type JournalCatch = LakeFish & { readonly id: number };

export type PlayerSession = {
  readonly fishing: FishingState;
  readonly speciesRandomState: number;
  readonly attemptId: number;
  readonly fish: LakeFish | null;
  readonly journal: readonly JournalCatch[];
};

export function createPlayerSession(seed: number, strikeWindowSteps = 120): PlayerSession {
  return {
    fishing: createFishing(seed, 'small', strikeWindowSteps),
    speciesRandomState: (seed ^ 0x9e3779b9) >>> 0,
    attemptId: 0,
    fish: null,
    journal: [],
  };
}

function startAttempt(session: PlayerSession): PlayerSession {
  if (
    !Number.isSafeInteger(session.attemptId) ||
    session.attemptId < 0 ||
    session.attemptId >= Number.MAX_SAFE_INTEGER
  ) {
    throw new RangeError(
      'The session requires a safe, nonnegative attempt identity with room for another cast.',
    );
  }
  const { fish, randomState } = drawLakeFish(session.speciesRandomState);
  const previous = session.fishing;
  return {
    ...session,
    attemptId: session.attemptId + 1,
    fish,
    speciesRandomState: randomState,
    fishing: {
      ...createFishing(previous.randomState, fish.encounter, previous.strikeWindowSteps),
      direction: previous.direction,
    },
  };
}

export function replayPlayerSession(initial: PlayerSession, commands: readonly FishingCommand[]) {
  let session = initial;
  const events = [];
  for (const command of commands) {
    if (command.type === 'start-cast' && canStartCast(session.fishing))
      session = startAttempt(session);
    const result = replayFishing(session.fishing, [command]);
    session = { ...session, fishing: result.state };
    // Core cast IDs and ticks belong to one attempt; the outer ID identifies it across the session.
    events.push(...result.events.map((event) => ({ ...event, attemptId: session.attemptId })));
    if (session.fish && result.events.some((event) => event.type === 'catch')) {
      session = {
        ...session,
        journal: [...session.journal, { id: session.attemptId, ...session.fish }],
      };
    }
  }
  return { session, events };
}
