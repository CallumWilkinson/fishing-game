# Foundations progress

**Milestone 0 is approved and in progress.** Gameplay, deployment and
autonomous merging remain outside the current installation.

## Verified on GitHub

- [Setup #1](https://github.com/CallumWilkinson/fishing-game/pull/1) merged with
  explicit approval. Independent review caught an unprotected instruction
  path and two PRs sharing one status. Both fixes passed re-review.
- [File check run](https://github.com/CallumWilkinson/fishing-game/actions/runs/50754334953)
  used main at `82b960b`. It passed [ordinary documentation #2](https://github.com/CallumWilkinson/fishing-game/pull/2)
  at `502cf80`, rejected [tooling #3](https://github.com/CallumWilkinson/fishing-game/pull/3)
  at `421cf7c` and rejected [specification #4](https://github.com/CallumWilkinson/fishing-game/pull/4)
  at `df4c2f0`. Neither protected change had owner approval. These verdicts
  apply only to those commits. A new revision must receive fresh results.
- [Browser job](https://github.com/CallumWilkinson/fishing-game/actions/runs/50725464217)
  passed at `421cf7c`, including the commit range, title and shared fixture
  tests. Its success alone cannot authorise a merge.

## Local evidence and decisions

The clock and lake are test fixtures. The initial build measured 130,802
bytes of gzip JavaScript, 131,830 bytes including the page and styles, one
draw call and 1,008 triangles. Software WebGL 2 recovered the same image
after context loss in both phone orientations and desktop. The new keyboard
checks also passed. See [approved budgets](adr/0003-mobile-budgets.md).
No physical device results or gameplay performance claims yet.

## Remaining work

- Engineering must finish save, offline, replay, asset, visual and security
  checks and confirm the complete pipeline on each proposed revision.
  Test the advisory reports and investigate any missing integrations.
- The maintainer must verify [owner settings](repository-settings.md),
  including actual ruleset enforcement and review access. Test stale checks,
  approval withdrawal and shared-identity limitations before routine merges.
- An independent auditor must demonstrate isolated failures and clean
  reruns for every required gate. Record the results before moving on.
- The licence remains undecided. Keep third-party notices and record
  asset origins separately. No build has been published.
