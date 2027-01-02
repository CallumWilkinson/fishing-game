import { lakeSpecies } from '../sim/lake-species';
import type { PlayerSession } from '../sim/player-session';

export function bindJournal(changed: () => void, signal: AbortSignal) {
  const button = document.querySelector<HTMLButtonElement>('#journal-button')!;
  const dialog = document.querySelector<HTMLDialogElement>('#journal-dialog')!;
  const close = document.querySelector<HTMLButtonElement>('#journal-close')!;
  const count = document.querySelector<HTMLElement>('#journal-count')!;
  const records = document.querySelector<HTMLUListElement>('#journal-records')!;
  let previous: PlayerSession['journal'] | undefined;

  button.addEventListener(
    'click',
    () => {
      dialog.showModal();
      changed();
    },
    { signal },
  );
  close.addEventListener('click', () => dialog.close(), { signal });
  dialog.addEventListener('close', changed, { signal });

  function render(session: PlayerSession) {
    const journal = session.journal;
    if (previous === journal) return;
    previous = journal;
    count.textContent = `${journal.length} fish caught`;
    const entries = lakeSpecies.map((species) => {
      const catches = journal.filter((entry) => entry.speciesId === species.id);
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = species.name;
      const facts = document.createElement('span');
      const longest = catches.reduce((record, entry) => Math.max(record, entry.lengthMm), 0);
      const heaviest = catches.reduce((record, entry) => Math.max(record, entry.weightGrams), 0);
      facts.textContent = catches.length
        ? `${catches.length} caught · Longest ${longest / 10} cm · Heaviest ${(heaviest / 1000).toFixed(3)} kg`
        : 'Not caught yet';
      item.append(name, facts);
      return item;
    });
    records.replaceChildren(...entries);
  }

  button.hidden = false;
  return { render, isOpen: () => dialog.open };
}
