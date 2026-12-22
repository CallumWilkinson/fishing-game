# 0001. Run the game in the browser

## Decision

Use strict TypeScript, Vite, Three.js with WebGL 2 and Web Audio. Deliver a
static application through GitHub Pages once publication is approved. Keep
progress on the device in versioned IndexedDB saves. Validate imports with
Zod before writing. Support export, backup and recovery independently of the
service worker cache.

## Why

The player wants to open a free game on a phone without a login and return to
the same journal offline. Start with one small lake download. Let players fetch
other locations as needed. A browser storage reset can remove local progress,
so a transferable backup must remain available.

## Boundaries

Keep the simulation in plain TypeScript. A seed, starting state and timed
inputs must reproduce a session regardless of frame rate. Rendering, audio,
storage and input adapters depend on that simulation. The simulation cannot
depend on those adapters, browser APIs or wall-clock time.

## Verification

Use replay and generated sequence tests to check the state, including saves
during interruptions. Enforce import direction. Test the built site beneath
its repository path. Record mobile browser simulations separately from
physical phone measurements.
