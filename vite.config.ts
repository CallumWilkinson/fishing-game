import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/fishing-game/',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'three-core', test: /three\.core\.js$/ }] },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    expect: { requireAssertions: true },
    coverage: {
      provider: 'v8',
      include: ['src/sim/**/*.ts'],
      thresholds: { lines: 90, branches: 90 },
    },
  },
});
