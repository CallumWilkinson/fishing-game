import { castChargeSteps, type FishingCommand } from '../sim/fishing';
import type { PlayerSession } from '../sim/player-session';
import { bindHold } from './hold';

export function bindFishingControls(command: (input: FishingCommand) => void, signal: AbortSignal) {
  const panel = document.querySelector<HTMLElement>('#fishing-controls')!;
  const status = document.querySelector<HTMLElement>('#fishing-status')!;
  const castControls = document.querySelector<HTMLElement>('#cast-controls')!;
  const aim = document.querySelector<HTMLInputElement>('#casting-aim')!;
  const cast = document.querySelector<HTMLButtonElement>('#cast-button')!;
  const charge = document.querySelector<HTMLProgressElement>('#cast-charge')!;
  const bobber = document.querySelector<HTMLButtonElement>('#bobber')!;
  const strike = document.querySelector<HTMLButtonElement>('#strike-button')!;
  const fightControls = document.querySelector<HTMLElement>('#fight-controls')!;
  const reel = document.querySelector<HTMLButtonElement>('#reel-button')!;
  const left = document.querySelector<HTMLButtonElement>('#steer-left')!;
  const right = document.querySelector<HTMLButtonElement>('#steer-right')!;
  const tension = document.querySelector<HTMLMeterElement>('#fish-tension')!;
  const stamina = document.querySelector<HTMLMeterElement>('#fish-stamina')!;
  const distance = document.querySelector<HTMLMeterElement>('#fish-distance')!;
  const result = document.querySelector<HTMLElement>('#catch-result')!;
  const options = { signal };

  const steering = new Map<string, -1 | 1>();
  let previousCatchId = 0;
  let wasFighting = false;

  function steer(key: string, direction: -1 | 1, held: boolean) {
    if (held) {
      if (steering.has(key)) return;
      steering.set(key, direction);
    } else if (!steering.delete(key)) return;
    command({ type: 'steer', direction: [...steering.values()].at(-1) ?? 0 });
  }

  const holds = [
    bindHold(
      cast,
      () => command({ type: 'start-cast' }),
      () => command({ type: 'release' }),
      signal,
    ),
    bindHold(
      reel,
      () => command({ type: 'reel', held: true }),
      () => command({ type: 'reel', held: false }),
      signal,
    ),
    bindHold(
      left,
      () => steer('left-button', -1, true),
      () => steer('left-button', -1, false),
      signal,
    ),
    bindHold(
      right,
      () => steer('right-button', 1, true),
      () => steer('right-button', 1, false),
      signal,
    ),
  ];
  function releaseAll() {
    for (const hold of holds) hold.release();
    releaseSteeringKeys();
  }
  function releaseSteeringKeys() {
    steer('ArrowLeft', -1, false);
    steer('ArrowRight', 1, false);
  }

  function steeringKey(event: KeyboardEvent, held: boolean) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (held && fightControls.hidden) return;
    if (!held && !steering.has(event.key)) return;
    event.preventDefault();
    if (held && event.repeat) return;
    steer(event.key, event.key === 'ArrowLeft' ? -1 : 1, held);
  }

  fightControls.addEventListener('keydown', (event) => steeringKey(event, true), options);
  window.addEventListener('keyup', (event) => steeringKey(event, false), options);
  fightControls.addEventListener(
    'focusout',
    (event) => {
      if (!(event.relatedTarget instanceof Node) || !fightControls.contains(event.relatedTarget)) {
        releaseSteeringKeys();
      }
    },
    options,
  );
  window.addEventListener('blur', releaseAll, options);
  aim.addEventListener(
    'input',
    () => command({ type: 'aim', direction: aim.valueAsNumber }),
    options,
  );
  for (const button of [strike, bobber]) {
    button.addEventListener('click', () => command({ type: 'strike' }), options);
    button.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        if (!event.repeat && !button.disabled) command({ type: 'strike' });
      },
      options,
    );
  }

  function render(session: PlayerSession) {
    const { fishing, journal } = session;
    const { attempt, clock } = fishing;
    const casting = attempt.phase === 'casting';
    const waiting = attempt.phase === 'waiting' || attempt.phase === 'biting';
    const biting = attempt.phase === 'biting';
    const fighting = attempt.phase === 'fighting';
    const caught = attempt.phase === 'caught';
    panel.hidden = false;
    castControls.hidden = waiting || fighting;
    if (aim.valueAsNumber !== fishing.direction) aim.valueAsNumber = fishing.direction;
    aim.disabled = clock.paused;
    cast.disabled = clock.paused;
    const castLabel = casting ? 'Release to cast' : 'Hold to cast';
    if (cast.textContent !== castLabel) cast.textContent = castLabel;
    charge.hidden = !casting;
    if (casting) charge.value = Math.min(castChargeSteps, clock.tick - attempt.startedAt);

    bobber.hidden = !waiting;
    bobber.disabled = clock.paused;
    strike.hidden = !waiting;
    strike.disabled = !biting || clock.paused;
    if (waiting) {
      // The dock camera is fixed; these normalized positions remain in the
      // central water area on portrait and landscape views.
      bobber.style.left = `${50 + attempt.cast.direction}%`;
      bobber.style.top = `${58 - 13 * attempt.cast.distance}%`;
      bobber.dataset.biting = String(biting);
      const bobberLabel = biting ? 'Strike the bite' : 'Bobber, waiting for a bite';
      if (bobber.getAttribute('aria-label') !== bobberLabel)
        bobber.setAttribute('aria-label', bobberLabel);
    }

    if (wasFighting && !fighting) {
      for (const hold of holds.slice(1)) hold.reset();
      steering.clear();
    }
    wasFighting = fighting;
    fightControls.hidden = !fighting;
    for (const button of [reel, left, right]) button.disabled = clock.paused;
    if (fighting) {
      tension.value = attempt.fight.tension;
      stamina.value = attempt.fight.stamina;
      distance.max = Math.max(1000, attempt.fight.distance);
      distance.value = attempt.fight.distance;
    }
    result.hidden = !caught;
    if (caught) {
      const fish = journal.at(-1);
      if (fish && fish.id !== previousCatchId) {
        previousCatchId = fish.id;
        const previous = journal.slice(0, -1).filter((entry) => entry.speciesId === fish.speciesId);
        const record =
          previous.every((entry) => entry.lengthMm < fish.lengthMm) ||
          previous.every((entry) => entry.weightGrams < fish.weightGrams);
        result.textContent = `${fish.name} · ${fish.lengthMm / 10} cm · ${(fish.weightGrams / 1000).toFixed(3)} kg${record ? ' · New record!' : ''}`;
      }
    }
    let message: string;
    switch (attempt.phase) {
      case 'idle':
        message = 'Ready to cast';
        break;
      case 'casting':
        message = 'Charging cast';
        break;
      case 'waiting':
        message = 'Waiting for a bite';
        break;
      case 'biting':
        message = 'Bite! Tap the bobber to strike';
        break;
      case 'fighting':
        message = attempt.fight.running
          ? `Fish running ${attempt.fight.direction === -1 ? 'left' : 'right'}. Release reel and steer against it.`
          : 'Fish resting. Reel in.';
        break;
      case 'caught':
        message = 'Catch landed';
        break;
      case 'missed':
        message = 'Missed the bite. Cast again.';
        break;
      case 'line-break':
        message = 'Line broke. Cast again.';
        break;
      case 'escape':
        message = 'Fish escaped. Cast again.';
        break;
    }
    if (clock.paused) message = 'Fishing paused';
    if (status.textContent !== message) status.textContent = message;
  }

  return { releaseAll, render };
}
