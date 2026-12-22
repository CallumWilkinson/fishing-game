import assert from 'node:assert/strict';
import test from 'node:test';
import { Linter } from 'eslint';
import behaviour from './behaviour.mjs';

for (const [scenario, frameworkImport, call, extra] of [
  ['Alias', 'test as check', 'check', 'expect(value).toBe(1);'],
  ['SoftAssertion', 'test', 'test', 'expect.soft(value).toBe(1);'],
  ['Parameterised', 'test', 'test.each([1])', 'expect(value).toBe(1);'],
  ['ValidTest', 'test', 'test', ''],
]) {
  test('Given_' + scenario + '_When_Linting_Then_' + (extra ? 'Rejected' : 'Accepted'), () => {
    // Given
    const source = `
      import { ${frameworkImport}, expect } from 'vitest';
      ${call}('Given_One_When_AddingZero_Then_RemainsOne', () => {
        // Given
        const one = 1;
        // When
        const value = one + 0;
        // Then
        ${extra}
        expect(value).toBe(1);
      });
    `;
    // When
    const issues = new Linter().verify(source, {
      plugins: { project: { rules: { behaviour } } },
      rules: { 'project/behaviour': 'error' },
    });
    // Then
    assert.deepEqual(
      issues.map((issue) => issue.ruleId),
      extra ? ['project/behaviour'] : [],
    );
  });
}

// Static analysis exercise. This example is deliberately never called.
function escapeQuotes(value) {
  return value.replace("'", "''");
}
