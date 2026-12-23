import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluate, groupByHead } from './frozen-gates.mjs';

const owner = 42;
const machine = 43;
const repository = 123;
const identities = { ownerId: owner, machineId: machine, repositoryId: repository };
const head = 'a'.repeat(40);
const approval = { user: { id: owner }, body: '/approve-gates ' + head };
const label = { name: 'gates-approved' };
const ownerReview = { user: { id: owner }, state: 'APPROVED', commit_id: head };
const ownerLabelEvent = { id: 1, event: 'labeled', actor: { id: owner }, label };
const protectedFile = { filename: 'scripts/check.sh' };

function pull(labels = [], comments = 0) {
  return {
    head: { sha: head, repo: { id: repository } },
    base: { ref: 'main', repo: { id: repository } },
    user: { id: machine },
    changed_files: 1, labels, comments,
  };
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
  ['NewGameplayUnitTest', { filename: 'tests/gameplay/casting.test.ts', status: 'added' }, true],
  ['UpdatedGameplayUnitTest', { filename: 'tests/gameplay/casting.test.ts', status: 'modified' }, true],
  ['NewGameplayBrowserTest', { filename: 'e2e/gameplay/fishing.spec.ts', status: 'added' }, true],
  ['UpdatedGameplayBrowserTest', { filename: 'e2e/gameplay/fishing.spec.ts', status: 'modified' }, true],
  ['NewGameplayHelper', { filename: 'tests/gameplay/fishing.helper.ts', status: 'added' }, true],
  ['UpdatedBrowserHelper', { filename: 'e2e/gameplay/fishing.helper.ts', status: 'modified' }, true],
  ['RemovedGameplayTest', { filename: 'tests/gameplay/casting.test.ts', status: 'removed' }, false],
  ['RemovedGameplayHelper', { filename: 'e2e/gameplay/fishing.helper.ts', status: 'removed' }, false],
  ['UnknownGameplayStatus', { filename: 'tests/gameplay/casting.test.ts' }, false],
  ['UnexpectedGameplayStatus', { filename: 'tests/gameplay/casting.test.ts', status: 'changed' }, false],
  ['RenamedGameplayTest', { filename: 'tests/gameplay/aim.test.ts', previous_filename: 'tests/gameplay/casting.test.ts', status: 'renamed' }, false],
  ['MovedGameplayTestToSource', { filename: 'src/sim/casting.ts', previous_filename: 'tests/gameplay/casting.test.ts', status: 'renamed' }, false],
  ['MovedFoundationTest', { filename: 'tests/gameplay/clock.test.ts', previous_filename: 'tests/clock.test.ts', status: 'renamed' }, false],
  ['FoundationUnitTest', { filename: 'tests/clock.test.ts', status: 'modified' }, false],
  ['FoundationBrowserTest', { filename: 'e2e/scene.spec.ts', status: 'modified' }, false],
  ['FoundationFixture', { filename: 'e2e/fixture/session.ts', status: 'modified' }, false],
  ['GameplayConfig', { filename: 'tests/gameplay/vitest.config.test.ts', status: 'added' }, false],
  ['GameplayHiddenFile', { filename: 'tests/gameplay/.casting.test.ts', status: 'added' }, false],
  ['GameplayCaseVariant', { filename: 'TESTS/gameplay/casting.test.ts', status: 'added' }, false],
  ['GameplayNestedPath', { filename: 'tests/gameplay/sub/casting.test.ts', status: 'added' }, false],
  ['GameplayWrongSuffix', { filename: 'e2e/gameplay/fishing.test.ts', status: 'added' }, false],
  ['VisualBaseline', { filename: 'e2e/baselines/lake-portrait.png', status: 'modified' }, false],
  ['GameplayUnknownTool', { filename: 'tests/gameplay/setup.ts', status: 'added' }, false],
]) {
  test('Given_' + scenario + '_When_CheckingPaths_Then_' + (allowed ? 'Passes' : 'NeedsApproval'), () => {
    // Given
    const pr = pull();
    // When
    const result = evaluate(pr, { files: [file], comments: [], reviews: [], events: [] }, identities);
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
    const result = evaluate(pr, { files: [protectedFile], comments, reviews: [ownerReview], events: [ownerLabelEvent] }, identities);
    // Then
    assert.equal(result, allowed);
  });
}

test('Given_TruncatedPaths_When_CheckingApproval_Then_RefusesDecision', () => {
  // Given
  const pr = { ...pull(), changed_files: 2 };
  // When
  const inspect = () => evaluate(pr, { files: [{ filename: 'README.md' }], comments: [], reviews: [], events: [] }, identities);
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

const ordinaryFile = { filename: 'src/sim/casting.ts' };

for (const [scenario, author, sourceRepository, labels, comments, allowed] of [
  ['OwnerInternal', { id: owner }, { id: repository }, [], [], true],
  ['MachineInternal', { id: machine }, { id: repository }, [], [], true],
  ['OtherInternalAuthor', { id: 7 }, { id: repository }, [], [], false],
  ['UnapprovedFork', { id: 7 }, { id: 999 }, [], [], false],
  ['TrustedAuthorFork', { id: machine }, { id: 999 }, [], [], false],
  ['MissingAuthor', null, { id: repository }, [], [], false],
  ['MissingHeadRepository', { id: machine }, null, [], [], false],
  ['SelfApprovedFork', { id: 7 }, { id: 999 }, [label], [{ ...approval, user: { id: 7 } }], false],
  ['MachineApprovedFork', { id: 7 }, { id: 999 }, [label], [{ ...approval, user: { id: machine } }], false],
  ['OwnerApprovedFork', { id: 7 }, { id: 999 }, [label], [approval], true],
  ['ChangedExternalRevision', { id: 7 }, { id: 999 }, [label], [{ ...approval, body: '/approve-gates ' + 'b'.repeat(40) }], false],
  ['RevokedExternalApproval', { id: 7 }, { id: 999 }, [], [approval], false],
]) {
  test('Given_' + scenario + '_When_CheckingContributionOrigin_Then_' + (allowed ? 'Passes' : 'Blocked'), () => {
    // Given
    const pr = { ...pull(labels, comments.length), user: author, head: { sha: head, repo: sourceRepository } };
    // When
    const result = evaluate(pr, { files: [ordinaryFile], comments, reviews: [ownerReview], events: [ownerLabelEvent] }, identities);
    // Then
    assert.equal(result, allowed);
  });
}

test('Given_MachineApprovalOfProtectedChange_When_Verifying_Then_Blocked', () => {
  // Given
  const comments = [{ ...approval, user: { id: machine } }];
  const pr = pull([label], comments.length);
  // When
  const result = evaluate(pr, { files: [protectedFile], comments, reviews: [{ ...ownerReview, user: { id: machine } }], events: [ownerLabelEvent] }, identities);
  // Then
  assert.equal(result, false);
});

test('Given_UnverifiedTarget_When_CheckingContribution_Then_RefusesDecision', () => {
  // Given
  const pr = { ...pull(), base: { ref: 'main', repo: { id: 999 } } };
  // When
  const inspect = () => evaluate(pr, { files: [ordinaryFile], comments: [], reviews: [], events: [] }, identities);
  // Then
  assert.throws(inspect, /Unverified pull request target/);
});

test('Given_SharedOwnerAndMachineIdentity_When_CheckingContribution_Then_RefusesDecision', () => {
  // Given
  const sharedIdentity = { ...identities, machineId: owner };
  // When
  const inspect = () => evaluate(pull(), { files: [ordinaryFile], comments: [], reviews: [], events: [] }, sharedIdentity);
  // Then
  assert.throws(inspect, /Invalid trusted identity configuration/);
});

for (const [scenario, reviews, events, allowed] of [
  ['CommentAndLabelButNoReview', [], [ownerLabelEvent], false],
  ['MachineReview', [{ ...ownerReview, user: { id: machine } }], [ownerLabelEvent], false],
  ['StaleOwnerReview', [{ ...ownerReview, commit_id: 'b'.repeat(40) }], [ownerLabelEvent], false],
  ['DismissedOwnerReview', [{ ...ownerReview, state: 'DISMISSED' }], [ownerLabelEvent], false],
  ['OwnerRequestsChangesAfterApproval', [ownerReview, { ...ownerReview, state: 'CHANGES_REQUESTED' }], [ownerLabelEvent], false],
  ['OwnerCommentsAfterApproval', [ownerReview, { ...ownerReview, state: 'COMMENTED' }], [ownerLabelEvent], true],
  ['OwnerApprovesAfterChangesRequested', [{ ...ownerReview, state: 'CHANGES_REQUESTED' }, ownerReview], [ownerLabelEvent], true],
  ['NoLabelHistory', [ownerReview], [], false],
  ['MachineAppliedLabel', [ownerReview], [{ ...ownerLabelEvent, actor: { id: machine } }], false],
  ['MachineRestoresRevokedLabel', [ownerReview], [ownerLabelEvent, { ...ownerLabelEvent, id: 2, event: 'unlabeled' }, { ...ownerLabelEvent, id: 3, actor: { id: machine } }], false],
  ['OwnerReappliesLabel', [ownerReview], [ownerLabelEvent, { ...ownerLabelEvent, id: 2, event: 'unlabeled' }, { ...ownerLabelEvent, id: 3 }], true],
]) {
  test('Given_' + scenario + '_When_CheckingExternalApproval_Then_' + (allowed ? 'Passes' : 'Blocked'), () => {
    // Given
    const pr = { ...pull([label], 1), user: { id: 7 }, head: { sha: head, repo: { id: 999 } } };
    // When
    const result = evaluate(pr, { files: [ordinaryFile], comments: [approval], reviews, events }, identities);
    // Then
    assert.equal(result, allowed);
  });
}

test('Given_ExternalGameplayTest_When_CheckingOrigin_Then_OwnerApprovalRequired', () => {
  // Given
  const pr = { ...pull(), user: { id: 7 }, head: { sha: head, repo: { id: 999 } } };
  const file = { filename: 'tests/gameplay/casting.test.ts', status: 'added' };
  // When
  const result = evaluate(pr, { files: [file], comments: [], reviews: [], events: [] }, identities);
  // Then
  assert.equal(result, false);
});

test('Given_OwnerApprovedGameplayTestRemoval_When_CheckingApproval_Then_Passes', () => {
  // Given
  const pr = pull([label], 1);
  const file = { filename: 'tests/gameplay/casting.test.ts', status: 'removed' };
  // When
  const result = evaluate(pr, { files: [file], comments: [approval], reviews: [ownerReview], events: [ownerLabelEvent] }, identities);
  // Then
  assert.equal(result, true);
});
