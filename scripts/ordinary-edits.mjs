import { createHash } from 'node:crypto';

const shaPattern = /^[a-f0-9]{40}$/;
const originalSource = /^src\/(?:[a-z0-9][a-z0-9-]*\/)*[a-z0-9][a-z0-9-]*\.ts$/;
const noAttribution = 'No third-party attribution';
const manifestLimit = 256 * 1024;
const rootPaths = ['index.html', 'assets.json'];

function isRegular(entry) {
  return entry?.type === 'blob' && entry.mode === '100644' && shaPattern.test(entry.sha);
}

function isModifiedRoot(file) {
  return rootPaths.includes(file.filename) && file.status === 'modified' && !file.previous_filename;
}

export function isOrdinaryRootEdit(file, verified) {
  return isModifiedRoot(file) && verified.has(file.filename);
}

// The API supplies immutable, revision-addressed Git objects. Never import,
// check out or execute code from the contribution in the trusted scanner.
async function readTree(request, sha) {
  if (!shaPattern.test(sha)) throw new Error('Invalid commit SHA');
  const commit = await request('/git/commits/' + sha);
  if (commit.sha !== sha || !shaPattern.test(commit.tree?.sha)) {
    throw new Error('Unverified commit');
  }
  const tree = await request('/git/trees/' + commit.tree.sha + '?recursive=1');
  if (tree.sha !== commit.tree.sha || tree.truncated !== false || !Array.isArray(tree.tree)) {
    throw new Error('Unverified or truncated tree');
  }
  const entries = new Map(tree.tree.map(entry => [entry.path, entry]));
  if (entries.size !== tree.tree.length) throw new Error('Duplicate tree paths');
  return entries;
}

async function readManifest(request, sha) {
  const blob = await request('/git/blobs/' + sha);
  if (blob.sha !== sha || blob.encoding !== 'base64' ||
      !Number.isSafeInteger(blob.size) || blob.size < 0 ||
      typeof blob.content !== 'string') {
    throw new Error('Unverified manifest blob');
  }
  // Larger manifests are still eligible for explicit owner approval.
  if (blob.size > manifestLimit) return null;
  const encoded = blob.content.replace(/\r?\n/g, '');
  const bytes = Buffer.from(encoded, 'base64');
  const hash = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  if (bytes.length !== blob.size || bytes.toString('base64') !== encoded || hash !== sha) {
    throw new Error('Unverified manifest content');
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

function validManifest(records) {
  if (!Array.isArray(records)) return false;
  const seen = new Set();
  for (const record of records) {
    if (!record || Object.keys(record).sort().join(',') !== 'attribution,files,licence,origin' ||
        record.licence !== 'project-original' ||
        typeof record.origin !== 'string' || !record.origin.trim() ||
        typeof record.attribution !== 'string' || !record.attribution.trim() ||
        !Array.isArray(record.files) || !record.files.length) return false;
    for (const path of record.files) {
      if (typeof path !== 'string' || !path.trim() || seen.has(path)) return false;
      seen.add(path);
    }
  }
  return true;
}

function isNewSource(path, files, base, head) {
  const file = files.get(path);
  const entry = head.get(path);
  return originalSource.test(path) && !base.has(path) &&
    file?.status === 'added' && !file.previous_filename &&
    isRegular(entry) && entry.sha === file.sha;
}

function isAppendOnly(before, after, files, base, head) {
  if (!validManifest(before) || !validManifest(after) || after.length < before.length) return false;
  let additions = 0;
  for (const [index, record] of after.entries()) {
    const old = before[index];
    if (old && (record.origin !== old.origin || record.licence !== old.licence ||
        record.attribution !== old.attribution || record.files.length < old.files.length ||
        !old.files.every((path, i) => record.files[i] === path))) return false;
    const added = record.files.slice(old?.files.length ?? 0);
    if (added.length && (record.attribution !== noAttribution ||
        !added.every(path => isNewSource(path, files, base, head)))) return false;
    additions += added.length;
  }
  return additions > 0;
}

export async function readOrdinaryEdits(request, baseSha, headSha, changedFiles) {
  const verified = new Set();
  const candidates = changedFiles.filter(isModifiedRoot);
  if (!candidates.length) return verified;
  const files = new Map(changedFiles.map(file => [file.filename, file]));
  if (files.size !== changedFiles.length) throw new Error('Duplicate changed paths');
  const [base, head] = await Promise.all([readTree(request, baseSha), readTree(request, headSha)]);
  for (const file of candidates) {
    const previous = base.get(file.filename);
    const current = head.get(file.filename);
    if (!isRegular(previous) || !isRegular(current) ||
        current.sha !== file.sha || current.sha === previous.sha) continue;
    if (file.filename === 'index.html') {
      verified.add(file.filename);
    } else {
      const [before, after] = await Promise.all([
        readManifest(request, previous.sha),
        readManifest(request, current.sha),
      ]);
      if (isAppendOnly(before, after, files, base, head)) verified.add(file.filename);
    }
  }
  return verified;
}
