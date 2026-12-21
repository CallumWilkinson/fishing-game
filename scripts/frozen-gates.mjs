// Only ordinary game source and prose can proceed without owner approval.
// A new type of tooling stays protected by default during foundations.
function requiresApproval(path) {
  const name = path.toLowerCase();
  if (name === 'readme.md') return false;
  if (name === 'docs/spec.md') return true;
  if (name.split('/').some(part => part.startsWith('.'))) return true;
  if (/(^|\/)(agents(\.override)?\.md|[^/]+\.config\.[^/]+)$/.test(name)) return true;
  if (/(^|\/)(__snapshots__|__tests__|__fixtures__|scripts)(\/|$)/.test(name)) return true;
  if (/\.(test|spec)\.ts$/.test(name)) return true;
  return !/^(docs\/.+\.md|src\/.+\.(ts|css|html))$/.test(name);
}

// GitHub commit statuses share a namespace across PRs with the same head.
export function groupByHead(pulls) {
  const groups = new Map();
  for (const pr of pulls) {
    if (!groups.has(pr.head.sha)) groups.set(pr.head.sha, []);
    groups.get(pr.head.sha).push(pr.number);
  }
  return groups;
}

export function evaluate(pr, files, comments, ownerId) {
  if (!files.length || files.length !== pr.changed_files || comments.length !== pr.comments) {
    throw new Error('Incomplete PR metadata');
  }

  const protectedChange = files.some(file =>
    requiresApproval(file.filename) ||
    (file.previous_filename && requiresApproval(file.previous_filename))
  );
  if (!protectedChange) return true;

  const hasLabel = pr.labels.some(label => label.name === 'gates-approved');
  const hasApproval = comments.some(comment =>
    comment.user?.id === ownerId &&
    comment.body.trim() === '/approve-gates ' + pr.head.sha
  );
  return hasLabel && hasApproval;
}
