import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const workflow = readFileSync(
  new URL('../.github/workflows/foundations.yml', import.meta.url),
  'utf8',
);
const mainPush =
  "${{ !cancelled() && github.event_name == 'push' && github.ref == 'refs/heads/main' && github.repository == 'CallumWilkinson/fishing-game'";

function job(name) {
  const lines = workflow.split('\n');
  const start = lines.indexOf(`  ${name}:`);
  if (start < 0) throw new Error(`Missing job: ${name}`);
  const next = lines.findIndex((line, index) => index > start && /^  [a-z-]+:$/.test(line));
  return lines.slice(start + 1, next < 0 ? undefined : next).join('\n');
}

function admission(name) {
  const section = job(name);
  const needs = /^    needs: (.+)$/m.exec(section)?.[1];
  const condition = /^    if: >-\n((?: {6}[^\n]+\n?)+)/m.exec(section)?.[1].trim();
  return { needs, condition: condition?.replace(/\s+/g, ' ') };
}

test('Given_DeploymentJob_When_CheckingAdmission_Then_ExplicitNonCancelledGuardRequiresVerifiedMain', () => {
  // Given
  const expected = {
    needs: '[browser, quality]',
    condition: `${mainPush} && needs.browser.result == 'success' && needs.quality.result == 'success' }}`,
  };
  // When
  const actual = admission('deploy');
  // Then
  assert.deepEqual(actual, expected);
});

test('Given_MainDeliveryReceipt_When_CheckingAdmission_Then_ItRunsDespiteSkippedDeployment', () => {
  // Given
  const expected = { needs: 'deploy', condition: `${mainPush} }}` };
  // When
  const actual = admission('delivery');
  // Then
  assert.deepEqual(actual, expected);
});

for (const [result, exitCode] of [
  ['success', 0],
  ['failure', 1],
  ['skipped', 1],
  ['cancelled', 1],
  ['', 1],
]) {
  test(`Given_DeploymentResult${result || 'Missing'}_When_CheckingDeliveryReceipt_Then_ReturnsExit${exitCode}`, () => {
    // Given
    const command = /^        run: (.+)$/m.exec(job('delivery'))?.[1];
    if (!command) throw new Error('Missing delivery receipt command');
    // When
    const actual = spawnSync('bash', ['-e', '-c', command], {
      env: { ...process.env, DEPLOYMENT: result },
    }).status;
    // Then
    assert.equal(actual, exitCode);
  });
}
