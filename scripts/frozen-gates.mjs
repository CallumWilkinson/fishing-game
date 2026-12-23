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

export function evaluate(pr, { files, comments, reviews, events }, { ownerId, repositoryId, machineId }) {
  if (!Number.isSafeInteger(ownerId) || ownerId <= 0 ||
      !Number.isSafeInteger(repositoryId) || repositoryId <= 0 ||
      !Number.isSafeInteger(machineId) || machineId <= 0 || machineId === ownerId) {
    throw new Error('Invalid trusted identity configuration');
  }
  if (pr.base?.repo?.id !== repositoryId || pr.base.ref !== 'main') {
    throw new Error('Unverified pull request target');
  }
  if (!files.length || files.length !== pr.changed_files || comments.length !== pr.comments) {
    throw new Error('Incomplete PR metadata');
  }

  const trustedAuthor = pr.user?.id === ownerId || pr.user?.id === machineId;
  const trustedContribution = trustedAuthor && pr.head?.repo?.id === repositoryId;
  const protectedChange = files.some(file =>
    requiresApproval(file.filename) ||
    (file.previous_filename && requiresApproval(file.previous_filename))
  );
  if (trustedContribution && !protectedChange) return true;

  const hasLabel = pr.labels.some(label => label.name === 'gates-approved');
  const latestLabelEvent = events
    .filter(event => ['labeled', 'unlabeled'].includes(event.event) && event.label?.name === 'gates-approved')
    .sort((left, right) => left.id - right.id)
    .at(-1);
  const ownerAppliedLabel = latestLabelEvent?.event === 'labeled' && latestLabelEvent.actor?.id === ownerId;
  const hasApproval = comments.some(comment =>
    comment.user?.id === ownerId &&
    comment.body.trim() === '/approve-gates ' + pr.head.sha
  );
  // GitHub returns reviews in chronological order. An editable comment is
  // not proof of approval; require the owner's latest decisive review.
  const ownerReview = reviews.filter(review =>
    review.user?.id === ownerId && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)
  ).at(-1);
  const approvedCurrentRevision = ownerReview?.state === 'APPROVED' && ownerReview.commit_id === pr.head.sha;
  return hasLabel && ownerAppliedLabel && hasApproval && approvedCurrentRevision;
}
