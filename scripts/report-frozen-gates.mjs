import { evaluate, groupByHead } from './frozen-gates.mjs';

const repo = process.env.GITHUB_REPOSITORY;
const mainSha = process.env.GITHUB_SHA;
const ownerId = Number(process.env.GITHUB_REPOSITORY_OWNER_ID);
const runUrl = process.env.GITHUB_SERVER_URL + '/' + repo + '/actions/runs/' + process.env.GITHUB_RUN_ID;

async function request(path, body) {
  const response = await fetch(process.env.GITHUB_API_URL + '/repos/' + repo + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + process.env.GITHUB_TOKEN,
      'Content-Type': 'application/json',
    },
    redirect: 'error',
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('GitHub API returned ' + response.status);
  return response.json();
}

async function list(path) {
  const items = [];
  for (let page = 1; ; page++) {
    const query = new URLSearchParams({ per_page: 100, page });
    const batch = await request(path + (path.includes('?') ? '&' : '?') + query);
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

async function inspect(numbers, sha) {
  const [number] = numbers;
  const pull = '/pulls/' + number;
  const path = '/statuses/' + sha;
  const description = numbers.length > 1
    ? 'Multiple PRs share this head. Use a separate commit for each PR.'
    : 'PR #' + number + ' against ' + mainSha;
  const previous = (await list('/commits/' + sha + '/statuses'))
    .find(status => status.context === 'frozen-gates');

  let state = 'error';
  try {
    if (numbers.length > 1) {
      state = 'failure';
      return;
    }
    const files = await list(pull + '/files');
    const comments = await list('/issues/' + number + '/comments');
    const current = await request(pull);
    if (current.state !== 'open' || current.base.ref !== 'main' ||
        current.head.sha !== sha || current.base.sha !== mainSha) {
      throw new Error('PR or base revision changed during inspection');
    }
    state = evaluate(current, files, comments, ownerId) ? 'success' : 'failure';
  } finally {
    // Avoid creating a new status every 15 minutes for an unchanged verdict.
    if (previous?.state !== state || previous.description !== description) {
      await request(path, { context: 'frozen-gates', state, description, target_url: runUrl });
    }
    console.log(description, sha, state);
  }
}

const pulls = await list('/pulls?state=open&base=main');
for (const [sha, numbers] of groupByHead(pulls)) {
  try {
    await inspect(numbers, sha);
  } catch (error) {
    console.error('Could not verify PRs', numbers, error.message);
    process.exitCode = 1;
  }
}
