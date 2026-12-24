// One reproducible 32-bit draw, with no external time or randomness.
export function nextRandom(state: number): number {
  return (Math.imul(state, 1664525) + 1013904223) >>> 0;
}
