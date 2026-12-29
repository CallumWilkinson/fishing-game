import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const workflow = readFileSync(
  new URL('../.github/workflows/frozen-gates.yml', import.meta.url),
  'utf8',
);
// Exercise the actual admission script from the workflow, not a second implementation.
const script = workflow.match(/node --input-type=module <<'NODE'\n([\s\S]+?)\n {10}NODE\n/)?.[1];
if (!script) throw new Error('Missing scan request admission script');

function checkRequest(event) {
  const directory = mkdtempSync(join(tmpdir(), 'scan-request-'));
  try {
    const eventPath = join(directory, 'event.json');
    const outputPath = join(directory, 'output');
    writeFileSync(eventPath, JSON.stringify(event));
    writeFileSync(outputPath, '');
    const result = spawnSync(process.execPath, ['--input-type=module'], {
      input: script,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_EVENT_PATH: eventPath, GITHUB_OUTPUT: outputPath },
    });
    return { status: result.status, output: readFileSync(outputPath, 'utf8') };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function edited(before, after) {
  return { changes: { body: { from: before } }, issue: { body: after } };
}

for (const [scenario, event, admitted] of [
  ['ChangedRequest', edited('Request: first', 'Request: second'), true],
  [
    'ChangedRequestInFullIssue',
    edited('Header\n\nRequest: first\n\nKeep open.', 'Header\n\nRequest: second\n\nKeep open.'),
    true,
  ],
  [
    'ChangedRequestWithCRLF',
    edited('Header\r\nRequest: first\r\n', 'Header\r\nRequest: second\r\n'),
    true,
  ],
  ['RequestCaseChange', edited('Request: First', 'Request: first'), true],
  [
    'TitleOnlyEdit',
    { changes: { title: { from: 'Old title' } }, issue: { body: 'Request: first' } },
    false,
  ],
  ['UnchangedBody', edited('Request: first', 'Request: first'), false],
  ['ChangedExplanationOnly', edited('Old text\nRequest: first', 'New text\nRequest: first'), false],
  ['WhitespaceOnlyChange', edited('Request: first', 'Request:   first  '), false],
  ['MissingPreviousBody', { changes: { body: {} }, issue: { body: 'Request: second' } }, false],
  ['InvalidPreviousBody', edited({ value: 'Request: first' }, 'Request: second'), false],
  ['MissingCurrentBody', edited('Request: first', null), false],
  ['MissingOldRequest', edited('No request field', 'Request: second'), false],
  ['BlankOldRequest', edited('Request: ', 'Request: second'), false],
  ['RemovedRequest', edited('Request: first', 'No request field'), false],
  ['BlankNewRequest', edited('Request: first', 'Request:   '), false],
  ['DuplicateOldRequest', edited('Request: first\nRequest: duplicate', 'Request: second'), false],
  ['DuplicateNewRequest', edited('Request: first', 'Request: second\n  Request: duplicate'), false],
]) {
  test(
    'Given_' + scenario + '_When_CheckingEditedIssue_Then_' + (admitted ? 'Admitted' : 'Rejected'),
    () => {
      // Given
      const expected = { status: 0, output: 'admitted=' + admitted + '\n' };
      // When
      const actual = checkRequest(event);
      // Then
      assert.deepEqual(actual, expected);
    },
  );
}
