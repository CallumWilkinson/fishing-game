import { z } from 'zod';
import { createPlayerCheckpoint, parsePlayerCheckpoint } from '../player-checkpoint';
import type { PlayerSession } from '../sim/player-session';
import {
  alreadyRecorded,
  choosePendingCatch,
  clearPendingCatch,
  readPendingCatches,
  writePendingCatch,
} from './pending-catch';

export class SaveConflictError extends Error {
  constructor() {
    super('Another page changed the save.');
  }
}

const databaseName = 'greenwood-player';
const storeName = 'sessions';
const slotKey = 'player';
const slotSchema = z.strictObject({
  revision: z.int().positive(),
  writer: z.uuid().optional(),
  current: z.unknown(),
  backup: z.unknown(),
});

function validCheckpoint(input: unknown) {
  try {
    return parsePlayerCheckpoint(input);
  } catch {
    return undefined;
  }
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () =>
      reject(new Error('Could not open save storage.', { cause: request.error }));
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Save storage is blocked by another open page.'));
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

type LoadedPlayer = (
  | { source: 'new'; session: null }
  | { source: 'current' | 'backup' | 'pending'; session: PlayerSession }
) & { warning: boolean };

export async function openPlayerStore(
  factory: IDBFactory,
  recoveryStorage: Storage | undefined,
  recoveryUnavailable: () => void,
) {
  const writer = crypto.randomUUID();
  const database = await openDatabase(factory);
  let revision: number | undefined;
  let observedWriter: string | null = null;
  let durableCatchCount = 0;
  let pending: ReturnType<typeof writePendingCatch> | undefined;

  function load(): Promise<LoadedPlayer> {
    return new Promise((resolve, reject) => {
      // Reading and any recovery promotion use the same exclusive transaction.
      // A competing tab cannot advance the slot between validation and promotion.
      const transaction = database.transaction(storeName, 'readwrite', { durability: 'strict' });
      const store = transaction.objectStore(storeName);
      const request = store.get(slotKey);
      let loaded: LoadedPlayer;
      let nextRevision: number;
      let nextWriter: string | null;
      let cleanup: ReturnType<typeof readPendingCatches>['records'] = [];
      let failure: unknown;
      transaction.onabort = () =>
        reject(new Error('Could not restore the save.', { cause: failure ?? transaction.error }));
      transaction.oncomplete = () => {
        revision = nextRevision;
        observedWriter = nextWriter;
        durableCatchCount = loaded.session?.journal.length ?? 0;
        for (const record of cleanup) clearPendingCatch(recoveryStorage, record);
        resolve(loaded);
      };
      request.onsuccess = () => {
        try {
          const slot = request.result === undefined ? undefined : slotSchema.parse(request.result);
          const current = validCheckpoint(slot?.current);
          const backup = validCheckpoint(slot?.backup);
          const checkpoint = current ?? backup;
          if (slot && !checkpoint)
            throw new Error('Neither the current save nor its backup is valid.');
          nextRevision = slot?.revision ?? 0;
          nextWriter = slot?.writer ?? null;
          const pendingCatches = readPendingCatches(recoveryStorage);
          const { selected, recorded, warning } = choosePendingCatch(
            pendingCatches.records,
            { revision: nextRevision, writer: nextWriter },
            checkpoint,
          );
          const needsAttention = pendingCatches.warning || warning;
          cleanup = recorded;
          if (selected) {
            nextRevision++;
            if (!Number.isSafeInteger(nextRevision)) throw new Error('Save revision exhausted.');
            nextWriter = writer;
            const restored = selected.intent.checkpoint;
            store.put(
              { revision: nextRevision, writer, current: restored, backup: checkpoint ?? restored },
              slotKey,
            );
            cleanup.push(selected);
            loaded = { source: 'pending', session: restored.session, warning: needsAttention };
          } else {
            loaded = checkpoint
              ? {
                  source: current ? 'current' : 'backup',
                  session: checkpoint.session,
                  warning: needsAttention,
                }
              : { source: 'new', session: null, warning: needsAttention };
          }
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
    });
  }

  function save(session: PlayerSession): Promise<void> {
    return new Promise((resolve, reject) => {
      if (revision === undefined) throw new Error('Load a valid slot before saving.');
      const checkpoint = createPlayerCheckpoint(session);
      // A navigation can terminate even a strict IndexedDB transaction that
      // has not begun. Record the newly landed catch synchronously as a recovery
      // intent, not as a successful save. The transaction stays authoritative.
      if (
        session.fishing.attempt.phase === 'caught' &&
        session.journal.length > durableCatchCount
      ) {
        try {
          pending = writePendingCatch(
            recoveryStorage,
            writer,
            { revision, writer: observedWriter },
            checkpoint,
          );
        } catch {
          recoveryUnavailable();
        }
      }
      const transaction = database.transaction(storeName, 'readwrite', { durability: 'strict' });
      const store = transaction.objectStore(storeName);
      const request = store.get(slotKey);
      let nextRevision: number;
      let failure: unknown;
      transaction.onabort = () =>
        reject(
          failure instanceof Error
            ? failure
            : new Error('Save write was interrupted.', { cause: transaction.error }),
        );
      transaction.oncomplete = () => {
        revision = nextRevision;
        observedWriter = writer;
        durableCatchCount = checkpoint.session.journal.length;
        if (pending && alreadyRecorded(checkpoint, pending)) {
          clearPendingCatch(recoveryStorage, pending);
          pending = undefined;
        }
        resolve();
      };
      request.onsuccess = () => {
        try {
          const previous =
            request.result === undefined ? undefined : slotSchema.parse(request.result);
          if (
            (previous?.revision ?? 0) !== revision ||
            (previous?.writer ?? null) !== observedWriter
          )
            throw new SaveConflictError();
          const validPrevious = previous
            ? (validCheckpoint(previous.current) ?? validCheckpoint(previous.backup))
            : checkpoint;
          if (!validPrevious) throw new Error('No valid save remains to preserve.');
          nextRevision = revision + 1;
          if (!Number.isSafeInteger(nextRevision)) throw new Error('Save revision exhausted.');
          // Both checkpoints change together. In recovery, keep the last valid
          // backup rather than copying corrupted current data over it.
          store.put(
            { revision: nextRevision, writer, current: checkpoint, backup: validPrevious },
            slotKey,
          );
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
    });
  }

  return { load, save, close: () => database.close() };
}
