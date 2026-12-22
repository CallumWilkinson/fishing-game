import { z } from 'zod';

const clockSave = z.strictObject({
  version: z.literal(1),
  clock: z.strictObject({
    tick: z.int().nonnegative(),
    paused: z.boolean(),
  }),
});

export function parseSave(input: unknown) {
  return clockSave.parse(input);
}
