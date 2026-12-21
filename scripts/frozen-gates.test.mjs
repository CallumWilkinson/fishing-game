import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluate, groupByHead } from './frozen-gates.mjs';

const owner = 42;
const head = 'a'.repeat(40);
const approval = { user: { id: owner }, body: '/approve-gates ' + head };
const label = { name: 'gates-approved' };
const protectedFile = { filename: 'scripts/check.sh' };

function pull(labels = [], comments = 0) {
  return { head: { sha: head }, changed_files: 1, labels, comments };
}

for (const [scenario, file, allowed] of [
  ['OrdinarySource', { filename: 'src/sim/casting.ts' }, true],
  ['NestedRulebook', { filename: 'docs/AGENTS.md' }, false],
  ['OverridingInstructions', { filename: 'docs/AGENTS.override.md' }, false],
  ['ApprovedSpecification', { filename: 'DOCS/Spec.md' }, false],
  ['HiddenWorkflow', { filename: '.GitHub/workflows/build.yml' }, false],
  ['MovedGuard', { filename: 'src/fish.ts', previous_filename: 'SCRIPTS/guard.ts' }, false],
  ['AlternateConfig', { filename: 'src/vitest.config.ts' }, false],
  ['UnknownRootFile', { filename: 'new-tool.conf' }, false],
]) {
  test('Given_' + scenario + '_When_CheckingPaths_Then_' + (allowed ? 'Passes' : 'NeedsApproval'), () => {
    // Given
    const pr = pull();
    // When
    const result = evaluate(pr, [file], [], owner);
    // Then
    assert.equal(result, allowed);
  });
}

for (const [scenario, labels, comments, allowed] of [
  ['OwnerApproval', [label], [approval], true],
  ['LabelOnly', [label], [], false],
  ['RemovedLabel', [], [approval], false],
  ['OldApproval', [label], [{ ...approval, body: '/approve-gates ' + 'b'.repeat(40) }], false],
  ['OtherUser', [label], [{ ...approval, user: { id: 7 } }], false],
]) {
  test('Given_' + scenario + '_When_ChangingChecks_Then_' + (allowed ? 'Passes' : 'Blocked'), () => {
    // Given
    const pr = pull(labels, comments.length);
    // When
    const result = evaluate(pr, [protectedFile], comments, owner);
    // Then
    assert.equal(result, allowed);
  });
}

test('Given_TruncatedPaths_When_CheckingApproval_Then_RefusesDecision', () => {
  // Given
  const pr = { ...pull(), changed_files: 2 };
  // When
  const inspect = () => evaluate(pr, [{ filename: 'README.md' }], [], owner);
  // Then
  assert.throws(inspect, /Incomplete PR metadata/);
});

test('Given_SharedHead_When_GroupingPullRequests_Then_BothRequireOneDecision', () => {
  // Given
  const pulls = [{ ...pull(), number: 5 }, { ...pull(), number: 6 }];
  // When
  const groups = groupByHead(pulls);
  // Then
  assert.deepEqual(groups.get(head), [5, 6]);
});
