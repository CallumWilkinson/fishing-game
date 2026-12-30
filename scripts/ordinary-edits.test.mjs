import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { evaluate } from './frozen-gates.mjs';
import { readOrdinaryEdits } from './ordinary-edits.mjs';

const baseSha = 'a'.repeat(40);
const headSha = 'b'.repeat(40);
const baseTree = 'c'.repeat(40);
const headTree = 'd'.repeat(40);
const identities = { ownerId: 42, machineId: 43, repositoryId: 123 };
const record = (files, origin = 'Original procedural geometry') => ({
  files, origin, licence: 'project-original', attribution: 'No third-party attribution',
});
const original = record(['src/render/lake.ts', 'e2e/baselines/lake.png']);
const newSource = 'src/render/light.ts';
const newRecord = record(['src/environment/audio.ts'], 'Original procedural audio');

function fixture(before = [original], after = [original, newRecord], options = {}) {
  const objects = new Map();
  const files = [];
  const base = [];
  const head = [];
  function blob(content) {
    const bytes = Buffer.from(content);
    const sha = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
    objects.set('/git/blobs/' + sha, { sha, size: bytes.length, encoding: 'base64', content: bytes.toString('base64') });
    return sha;
  }
  function entry(path, content, mode = '100644') {
    return { path, type: 'blob', mode, sha: blob(content) };
  }
  function modify(path, oldContent, newContent, mode) {
    const previous = entry(path, oldContent);
    const current = entry(path, newContent, mode);
    base.push(previous);
    head.push(current);
    files.push({ filename: path, status: 'modified', sha: current.sha });
  }
  function add(path) {
    const current = entry(path, 'export const art = 1;');
    head.push(current);
    files.push({ filename: path, status: 'added', sha: current.sha });
  }
  if (options.manifest !== false) {
    modify('assets.json', JSON.stringify(before), options.rawAfter ?? JSON.stringify(after));
    for (const path of options.added ?? newRecord.files) add(path);
  }
  if (options.index) modify('index.html', '<main>Lake</main>', '<main>Fishing</main>', options.indexMode);
  objects.set('/git/commits/' + baseSha, { sha: baseSha, tree: { sha: baseTree } });
  objects.set('/git/commits/' + headSha, { sha: headSha, tree: { sha: headTree } });
  objects.set('/git/trees/' + baseTree + '?recursive=1', { sha: baseTree, truncated: false, tree: base });
  objects.set('/git/trees/' + headTree + '?recursive=1', { sha: headTree, truncated: false, tree: head });
  const pr = {
    head: { sha: headSha, repo: { id: 123 } }, base: { ref: 'main', repo: { id: 123 } },
    user: { id: 43 }, labels: [], comments: 0,
  };
  async function request(path) {
    if (!objects.has(path)) throw new Error('Unexpected API path');
    return objects.get(path);
  }
  async function allowed() {
    const ordinaryEdits = await readOrdinaryEdits(request, baseSha, headSha, files);
    return evaluate({ ...pr, changed_files: files.length }, {
      files, ordinaryEdits, comments: [], reviews: [], events: [],
    }, identities);
  }
  return { base, head, files, objects, pr, allowed };
}

for (const [scenario, before, after, options, allowed] of [
  ['AppendedOriginalRecord', [original], [original, newRecord], {}, true],
  ['AppendedOriginalFile', [original], [record([...original.files, newSource])], { added: [newSource] }, true],
  ['BothKindsOfAppend', [original], [record([...original.files, newSource]), newRecord], { added: [newSource, ...newRecord.files] }, true],
  ['CombinedInterfaceAndAsset', [original], [original, newRecord], { index: true }, true],
  ['ExistingOriginChanged', [original], [{ ...original, origin: 'Other' }, newRecord], {}, false],
  ['ExistingLicenceChanged', [original], [{ ...original, licence: 'other' }, newRecord], {}, false],
  ['ExistingAttributionChanged', [original], [{ ...original, attribution: 'Someone' }, newRecord], {}, false],
  ['NewThirdPartyAttribution', [original], [original, { ...newRecord, attribution: 'Someone' }], {}, false],
  ['RecordRemoved', [original, newRecord], [original], {}, false],
  ['FileRemoved', [original], [record([original.files[0]]), newRecord], {}, false],
  ['FileReordered', [original], [record([...original.files].reverse()), newRecord], {}, false],
  ['RecordInsertedBeforeExisting', [original], [newRecord, original], {}, false],
  ['DuplicateFile', [original], [original, newRecord, newRecord], {}, false],
  ['NoAddition', [original], [original], {}, false],
  ['UnlistedNewFile', [original], [original, newRecord], { added: [newSource] }, false],
  ['VisualAsset', [original], [original, record(['e2e/baselines/new.png'])], { added: ['e2e/baselines/new.png'] }, false],
  ['BinarySourceAsset', [original], [original, record(['src/render/lake.png'])], { added: ['src/render/lake.png'] }, false],
  ['ManifestedTest', [original], [original, record(['src/render/lake.test.ts'])], { added: ['src/render/lake.test.ts'] }, false],
  ['UnknownField', [original], [original, { ...newRecord, extra: true }], {}, false],
  ['InvalidJson', [original], [], { rawAfter: '{' }, false],
  ['OversizedManifest', [original], [], { rawAfter: ' '.repeat(256 * 1024 + 1) }, false],
  ['ExistingInterface', [], [], { manifest: false, index: true }, true],
  ['SymlinkInterface', [], [], { manifest: false, index: true, indexMode: '120000' }, false],
]) {
  test('Given_' + scenario + '_When_CheckingOrdinaryEdits_Then_' + (allowed ? 'Passes' : 'NeedsApproval'), async () => {
    // Given
    const change = fixture(before, after, options);
    // When
    const result = await change.allowed();
    // Then
    assert.equal(result, allowed);
  });
}

for (const [scenario, change] of [
  ['AssetAlreadyExists', f => f.base.push(f.head.at(-1))],
  ['AssetSymlink', f => f.head.at(-1).mode = '120000'],
  ['AssetNotAdded', f => f.files.at(-1).status = 'modified'],
  ['MissingAssetBlob', f => f.head.pop()],
  ['IncorrectAssetSha', f => f.files.at(-1).sha = baseSha],
  ['IncorrectManifestSha', f => f.files[0].sha = baseSha],
  ['RenamedManifest', f => f.files[0].previous_filename = 'old-assets.json'],
  ['AddedManifest', f => f.files[0].status = 'added'],
  ['ManifestExecutable', f => f.head[0].mode = '100755'],
  ['UntrustedAuthor', f => f.pr.user.id = 99],
  ['ExternalFork', f => f.pr.head.repo.id = 456],
  ['AlsoChangesFixture', f => f.files.push({ filename: 'e2e/fixture/session.ts', status: 'modified' })],
  ['AlsoChangesReference', f => f.files.push({ filename: 'e2e/baselines/lake.png', status: 'modified' })],
  ['AlsoChangesPolicy', f => f.files.push({ filename: 'scripts/frozen-gates.mjs', status: 'modified' })],
]) {
  test('Given_' + scenario + '_When_CheckingOrdinaryEdits_Then_NeedsApproval', async () => {
    // Given
    const f = fixture();
    change(f);
    // When
    const result = await f.allowed();
    // Then
    assert.equal(result, false);
  });
}

for (const [scenario, change] of [
  ['TruncatedTree', f => f.objects.get('/git/trees/' + headTree + '?recursive=1').truncated = true],
  ['UnexpectedCommit', f => f.objects.get('/git/commits/' + headSha).sha = baseSha],
  ['UnexpectedTree', f => f.objects.get('/git/trees/' + headTree + '?recursive=1').sha = baseTree],
  ['DuplicateTreePath', f => f.head.push(f.head[0])],
  ['DuplicateChangedPath', f => f.files.push(f.files[0])],
  ['CorruptedBlob', f => f.objects.get('/git/blobs/' + f.head[0].sha).content = 'AAAA'],
  ['WrongBlobSha', f => f.objects.get('/git/blobs/' + f.head[0].sha).sha = baseSha],
]) {
  test('Given_' + scenario + '_When_CheckingOrdinaryEdits_Then_RefusesDecision', async () => {
    // Given
    const f = fixture();
    change(f);
    // When
    const inspect = f.allowed;
    // Then
    await assert.rejects(inspect, /Unverified|Duplicate/);
  });
}

test('Given_UnverifiedRootEdits_When_CheckingPaths_Then_NeedsApproval', () => {
  // Given
  const { pr, files } = fixture();
  // When
  const allowed = evaluate({ ...pr, changed_files: files.length }, {
    files, comments: [], reviews: [], events: [],
  }, identities);
  // Then
  assert.equal(allowed, false);
});
