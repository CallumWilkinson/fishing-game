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
  at `df4c2f0`. Neither protected change had owner approval then. These verdicts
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

## Browser foundations on main

- After the owner added the label, the [trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/50754334953/job/157420423017)
  accepted the unchanged tooling revision `e66956a`. The specification
  remained blocked. PR #3 was squash merged as [24f2af6](https://github.com/CallumWilkinson/fishing-game/commit/24f2af632cf0a2739794b432e246359131512b74).
  Its tree matches the independently tested revision.
- The [main build](https://github.com/CallumWilkinson/fishing-game/actions/runs/50990873502)
  passed 19 Node, eight Vitest and 51 browser tests. Both CodeQL jobs and
  quality-gate passed. The fixture reached 100% line and branch coverage
  and killed all seven scored mutations. npm audit reported no known
  vulnerabilities. Dependency Review runs only on pull requests.

## Audit follow-up

- The [additional audit](foundation-audit.md#independent-audit-after-the-merge)
  caught twelve deliberate faults in local copies. The WebGL interruption
  trial kept the same fish and one reward after reloading the encounter.
- [Hosted trials](foundation-audit.md#hosted-checks-on-22-december-2026)
  showed that tests passing only on retry, vulnerable lockfile metadata and invalid
  title edits stop the required jobs. A High finding failed the separate
  CodeQL verdict even when the build and analysis jobs were green.
- The clean restoration of the disposable audit PR passed all required
  foundation jobs and the separate CodeQL verdict. [PR #5](https://github.com/CallumWilkinson/fishing-game/pull/5)
  was closed without merging.

## Specification and reporting installed

- The owner approved [PR #4](https://github.com/CallumWilkinson/fishing-game/pull/4).
  Its specification merged as `cb4fe60`, and the
  [main build](https://github.com/CallumWilkinson/fishing-game/actions/runs/51008636159)
  passed.
- The owner approved [PR #6](https://github.com/CallumWilkinson/fishing-game/pull/6)
  at `5f7728f`. Its [reporting job](https://github.com/CallumWilkinson/fishing-game/actions/runs/51008844675)
  collected three startup reports. The [foundation jobs](https://github.com/CallumWilkinson/fishing-game/actions/runs/51008894358)
  and separate CodeQL verdict passed.
- The [trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/51021147018)
  initially rejected the out-of-date base of PR #2. Updating that branch
  and rerunning the same trusted job resolved the error. PR #6 passed the
  scan and was squash merged as `5787bbe`. Its tree matches the reviewed
  reporting revision. The weekly trigger still needs live verification.
  Automated merging and publishing remain disabled.

## Remaining work

- Recheck the revision, security results and any protected change approval
  before every merge. Automatic deletion of merged branches was off during
  the [settings check](repository-settings.md). The shared owner account
  cannot establish who issued an approval.
- Confirm approval expiry on GitHub. The offline reporter rejected an
  outdated approval and removal of the label. Confirm the live scanning
  rule independently for missing and outdated results. A draft with
  multiple blockers cannot isolate the reason for a blocked merge.
- Recheck each PR against the latest main. Verify automatic review,
  branch deletion and scheduled reports.
- The licence remains undecided. Keep third-party notices and record
  asset origins separately. No build has been published.
