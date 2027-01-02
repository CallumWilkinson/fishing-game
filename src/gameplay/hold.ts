// A hold has exactly one owner, whether it began by pointer or keyboard.
// Cancelling the input releases its action rather than leaving it stuck.
export function bindHold(
  button: HTMLButtonElement,
  start: () => void,
  finish: () => void,
  signal: AbortSignal,
) {
  let held: { pointer: number } | { key: string } | undefined;
  const options = { signal };

  function reset() {
    const previous = held;
    held = undefined;
    if (previous && 'pointer' in previous && button.hasPointerCapture(previous.pointer)) {
      button.releasePointerCapture(previous.pointer);
    }
  }

  function release() {
    if (!held) return;
    reset();
    finish();
  }

  button.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || held || button.disabled) return;
      event.preventDefault();
      // Mouse players can hold reel and steer with arrow keys. Touch holds
      // must not steal focus from another simultaneous touch.
      if (event.pointerType === 'mouse') button.focus({ preventScroll: true });
      button.setPointerCapture(event.pointerId);
      held = { pointer: event.pointerId };
      start();
    },
    options,
  );
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    button.addEventListener(
      type,
      (event) => {
        if (held && 'pointer' in held && held.pointer === event.pointerId) release();
      },
      options,
    );
  }
  button.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      if (event.repeat || held || button.disabled) return;
      held = { key: event.key };
      start();
    },
    options,
  );
  button.addEventListener(
    'keyup',
    (event) => {
      if (held && 'key' in held && held.key === event.key) {
        event.preventDefault();
        release();
      }
    },
    options,
  );
  button.addEventListener(
    'blur',
    () => {
      if (held && 'key' in held) release();
    },
    options,
  );
  // Assistive technology can activate a button without a pointer or key hold.
  button.addEventListener(
    'click',
    (event) => {
      if (event.detail === 0 && !held && !button.disabled) {
        start();
        finish();
      }
    },
    options,
  );
  return { release, reset };
}
