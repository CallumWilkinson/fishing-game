import { replayPlayerSession, type PlayerSession } from '../sim/player-session';

type SaveStatus = 'saving' | 'saved' | 'failed';

// Persist significant transitions immediately and active progress at most once
// per simulation second. Transactions are started while the page is still
// running, not deferred until a later animation frame or idle callback.
export function createAutosave(
  save: (session: PlayerSession) => Promise<void>,
  show: (status: SaveStatus, error?: unknown) => void,
) {
  let previous: PlayerSession | undefined;
  let requested = 0;
  let failed = false;

  function update(session: PlayerSession) {
    const phase = session.fishing.attempt.phase;
    const clock = session.fishing.clock;
    const significant =
      !previous ||
      previous.attemptId !== session.attemptId ||
      previous.fishing.attempt.phase !== phase ||
      previous.fishing.clock.paused !== clock.paused;
    const ongoing =
      phase === 'casting' || phase === 'waiting' || phase === 'biting' || phase === 'fighting';
    const elapsed = clock.tick - (previous?.fishing.clock.tick ?? 0);
    const aimChanged = previous?.fishing.direction !== session.fishing.direction;
    if (!significant && !(elapsed >= 60 && (ongoing || aimChanged || failed))) return;
    previous = session;
    const id = ++requested;
    if (significant || failed) show('saving');
    void save(session).then(
      () => {
        if (id !== requested) return;
        failed = false;
        show('saved');
      },
      (error: unknown) => {
        if (id !== requested) return;
        failed = true;
        show('failed', error);
      },
    );
  }

  return { update };
}

// No physical input survives a page reload. Settle an interrupted charge at
// its saved tick and clear held fight controls without advancing active time.
export function prepareRestoredSession(session: PlayerSession): PlayerSession {
  return replayPlayerSession(session, [
    { type: 'resume' },
    { type: 'release' },
    { type: 'reel', held: false },
    { type: 'steer', direction: 0 },
    { type: 'pause' },
  ]).session;
}
