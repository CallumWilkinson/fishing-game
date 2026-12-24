import { z } from 'zod';
import { parseSave } from '../../src/save';
import { installFishingFixture } from '../gameplay/recovery.helper';

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('fixture', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('slots');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Storage unavailable'));
  });
}

const database = await openDatabase();

function read(slot: string, interrupt = false) {
  return new Promise<unknown>((resolve, reject) => {
    const transaction = database.transaction('slots');
    const request = transaction.objectStore('slots').get(slot);
    if (interrupt) transaction.abort();
    request.onsuccess = () => resolve(request.result as unknown);
    request.onerror = () => reject(request.error ?? new Error('Storage unavailable'));
  });
}

type Slot = 'one' | 'two';

async function save(slot: Slot, input: unknown, interrupt = false) {
  await write(slot, parseSave(input), interrupt);
}

async function write(slot: string, next: unknown, interrupt: boolean) {
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction('slots', 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(new Error('Write aborted'));
    const slots = transaction.objectStore('slots');
    const current = slots.get(slot);
    current.onsuccess = () => {
      if (current.result !== undefined) slots.put(current.result, slot + '-backup');
      slots.put(next, slot);
      if (interrupt) transaction.abort();
    };
  });
}

async function install(revision: string) {
  const registration = await navigator.serviceWorker.register('./worker.js?revision=' + revision);
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (!worker) throw new Error('Missing worker');
  return new Promise<string>((resolve) => {
    function check() {
      if (worker?.state === 'activated' || worker?.state === 'redundant') resolve(worker.state);
    }
    worker.addEventListener('statechange', check);
    check();
  });
}

// Version zero exists only as a migration fixture.
const legacy = z.strictObject({
  version: z.literal(0),
  tick: z.int().nonnegative(),
  paused: z.boolean(),
});

async function importFile(slot: Slot, json: string) {
  const input: unknown = JSON.parse(json);
  const previous = legacy.safeParse(input);
  if (!previous.success) return save(slot, input);
  const { tick, paused } = previous.data;
  await save(slot, { version: 1, clock: { tick, paused } });
}

async function load(slot: Slot, interrupt = false) {
  try {
    return { source: 'current', save: parseSave(await read(slot, interrupt)) };
  } catch {
    return { source: 'backup', save: parseSave(await read(slot + '-backup')) };
  }
}

async function exportFile(slot: Slot) {
  return JSON.stringify(parseSave(await read(slot)));
}

const fixture = { read, save, install, importFile, exportFile, load };
declare global {
  interface Window {
    fixture: typeof fixture;
  }
}
window.fixture = fixture;
installFishingFixture(read, write);
document.querySelector('output')!.value = 'Ready';
