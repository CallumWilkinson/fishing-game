# Foundations progress

**Milestone 0 is approved and in progress.** Gameplay, deployment and
autonomous merging remain outside the current installation.

## Verified on GitHub

- [Setup #1](https://github.com/CallumWilkinson/fishing-game/pull/1) merged with
  explicit approval. Independent review caught an unprotected instruction
  path and two PRs sharing one status. Both fixes passed re-review.
- [File check run](https://github.com/CallumWilkinson/fishing-game/actions/runs/50953375321/job/157298008447)
  used main at `82b960b`. It passed [ordinary documentation #2](https://github.com/CallumWilkinson/fishing-game/pull/2)
  at `5005e41`, rejected [tooling #3](https://github.com/CallumWilkinson/fishing-game/pull/3)
  at `e66956a` and rejected [specification #4](https://github.com/CallumWilkinson/fishing-game/pull/4)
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

## Independent checks on 22 December 2026

- [Local audit and retests](foundation-audit.md) document the three lint
  gaps, the false pass in generated tests and the results after corrections.
  All broken examples stayed in disposable workspaces.
- [Hosted run at 86ff5b9](https://github.com/CallumWilkinson/fishing-game/actions/runs/50930207583)
  completed on `86ff5b9`. It included browser save and offline tests, both
  CodeQL jobs and Dependency Review. A successful job does not prove the
  absence of security alerts. Every new revision needs a fresh result.
- The [hosted rerun after reopening](https://github.com/CallumWilkinson/fishing-game/actions/runs/50975665305)
  at `e66956a` passed all foundation jobs, including 19 Node guard tests,
  eight Vitest tests and 51 browser tests. CodeQL's
  [separate verdict](https://github.com/CallumWilkinson/fishing-game/runs/157229643243)
  reports no new alerts in the changed code. Dependency Review passed.
  The [trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/50754334953/job/157371950549)
  rejected the protected change while the approval label was absent.
  The owner comment matched the commit.
  The expected automatic Codex review has not appeared, but the independent
  reviews and local fault trials are recorded in the audit.
- The live [Protect Main ruleset](https://github.com/CallumWilkinson/fishing-game/rules/30103633)
  requires pull requests, squash, current checks from GitHub Actions,
  resolved discussions and CodeQL protection. It lists no bypasses.
  The owner confirmed the merge was blocked. GitHub also returned
  `blocked` for the reopened PR. Approval expiry still needs a live trial.

## Remaining work

- Recheck the exact revision, security results and owner approval just
  before merging. Automatic deletion of merged branches was off during
  the [settings check](repository-settings.md). The shared owner account
  cannot establish who issued an approval.
- Extend the audit to all remaining controls, including hosted security
  failures, stale results and the advisory reports. Keep automated merging
  off pending that evidence. Update the documentation branches after the
  shared workflow reaches main so they can run it too.
- The licence remains undecided. Keep third-party notices and record
  asset origins separately. No build has been published.
