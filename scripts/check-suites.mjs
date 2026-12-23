import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { relative } from 'node:path';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));

function gameplaySuites(directory, suffix) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.name.endsWith(suffix))
    .map((entry) => {
      if (!entry.isFile()) throw new Error('Gameplay suite must be a regular file: ' + entry.name);
      return directory + '/' + entry.name;
    });
}

// Check actual executions. A nonempty test file can still register zero tests.
const units = read('reports/unit.json').testResults;
for (const file of [
  'tests/clock.test.ts',
  'tests/session.test.ts',
  ...gameplaySuites('tests/gameplay', '.test.ts'),
]) {
  const results = units.find((suite) => relative('.', suite.name) === file)?.assertionResults;
  if (!results?.length || results.some((test) => test.status !== 'passed')) {
    throw new Error('Missing or unsuccessful tests in ' + file);
  }
}

const browser = read('reports/browser.json');
function testsIn(suite) {
  return [...suite.specs.flatMap((spec) => spec.tests), ...(suite.suites ?? []).flatMap(testsIn)];
}
for (const file of [
  'scene.spec.ts',
  'recovery.spec.ts',
  ...gameplaySuites('e2e/gameplay', '.spec.ts').map((file) => relative('e2e', file)),
]) {
  const suite = browser.suites.find((suite) => suite.file === file);
  if (!suite) throw new Error('Missing browser suite ' + file);
  const tests = testsIn(suite);
  for (const project of ['portrait', 'landscape', 'desktop']) {
    const group = tests.filter((test) => test.projectName === project);
    if (!group.length || group.some((test) => test.results[0]?.status !== 'passed')) {
      throw new Error('Missing or unsuccessful tests in ' + file + ' for ' + project);
    }
  }
}
