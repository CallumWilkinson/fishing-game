import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./check-suites.mjs', import.meta.url));

function verifyReports(unitResults, browserResults) {
  const directory = mkdtempSync(join(tmpdir(), 'fishing-suites-'));
  try {
    for (const path of ['reports', 'tests/gameplay', 'e2e/gameplay']) {
      mkdirSync(join(directory, path), { recursive: true });
    }
    writeFileSync(join(directory, 'tests/gameplay/casting.test.ts'), '// Synthetic suite');
    writeFileSync(join(directory, 'e2e/gameplay/fishing.spec.ts'), '// Synthetic suite');
    const units = [
      ...['tests/clock.test.ts', 'tests/session.test.ts'].map((file) => unit(file)),
      ...unitResults,
    ];
    const browsers = [
      ...['scene.spec.ts', 'recovery.spec.ts'].map((file) => browser(file)),
      ...browserResults,
    ];
    writeFileSync(join(directory, 'reports/unit.json'), JSON.stringify({ testResults: units }));
    writeFileSync(join(directory, 'reports/browser.json'), JSON.stringify({ suites: browsers }));
    const result = spawnSync(process.execPath, [script], { cwd: directory, encoding: 'utf8' });
    return { status: result.status, output: result.stderr };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function unit(name, statuses = ['passed']) {
  return { name, assertionResults: statuses.map((status) => ({ status })) };
}

function browser(file, projects = ['portrait', 'landscape', 'desktop'], status = 'passed') {
  return {
    file,
    specs: [{ tests: projects.map((projectName) => ({ projectName, results: [{ status }] })) }],
  };
}

const unitFile = 'tests/gameplay/casting.test.ts';
const browserFile = 'gameplay/fishing.spec.ts';

test('Given_DiscoveredGameplaySuites_When_ReportsContainPassingRuns_Then_Passes', () => {
  // Given
  const units = [unit(unitFile)];
  const browsers = [browser(browserFile)];
  // When
  const result = verifyReports(units, browsers);
  // Then
  assert.deepEqual(result, { status: 0, output: '' });
});

for (const [scenario, units, browsers, message] of [
  ['MissingUnitSuite', [], [browser(browserFile)], 'Missing or unsuccessful tests in ' + unitFile],
  [
    'EmptyUnitSuite',
    [unit(unitFile, [])],
    [browser(browserFile)],
    'Missing or unsuccessful tests in ' + unitFile,
  ],
  [
    'FailedUnitSuite',
    [unit(unitFile, ['failed'])],
    [browser(browserFile)],
    'Missing or unsuccessful tests in ' + unitFile,
  ],
  ['MissingBrowserSuite', [unit(unitFile)], [], 'Missing browser suite ' + browserFile],
  [
    'MissingBrowserProject',
    [unit(unitFile)],
    [browser(browserFile, ['portrait', 'landscape'])],
    'Missing or unsuccessful tests in ' + browserFile + ' for desktop',
  ],
  [
    'FailedBrowserProject',
    [unit(unitFile)],
    [browser(browserFile, ['portrait'], 'failed')],
    'Missing or unsuccessful tests in ' + browserFile + ' for portrait',
  ],
]) {
  test('Given_' + scenario + '_When_VerifyingGameplayReports_Then_Rejects', () => {
    // Given
    const expectedMessage = message;
    // When
    const result = verifyReports(units, browsers);
    // Then
    assert.deepEqual(
      { status: result.status, correctError: result.output.includes(expectedMessage) },
      { status: 1, correctError: true },
    );
  });
}
