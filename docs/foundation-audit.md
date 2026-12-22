# Independent local audit of PR #3

The 22 December 2026 audit covered the initial browser fixtures at GitHub commit `86ff5b93dbedfafc508b89ebff5a0160506901a9`. The isolated archive had Git tree `8af1df1ac1e625626f9c3e2c4592189ba076e56f`. Each group passed with clean inputs before and after isolated changes. None of the clean examples produced a false alarm.

**28 of 31 deliberate defects were rejected. Three passed unexpectedly.** This audit covers selected engineering controls only. The follow-up below records the corrections.

| Control | Deliberate change and observed result |
|---|---|
| Vitest lint | Focused and disabled tests triggered `no-focused-tests` and `no-disabled-tests`. |
| Test structure | Invalid name, missing Then, missing assertion, and a duplicate assertion in plain and parameterised tests all triggered `project/behaviour`. |
| Vitest runtime | An early return before the assertion caused one failure out of five for running zero assertions. All five passed again after restoration. |
| Browser lint | Focused and skipped tests failed. An unawaited assertion triggered `missing-playwright-await` and `no-floating-promises`. |
| Save operations | Dropping the await from a save triggered `no-floating-promises`. Using a promise as a condition triggered `no-misused-promises`. |
| Simulation | Direct access to window and Math.random failed lint, even with an inline opt-out for window. TypeScript rejected document with TS2584. Three.js and save imports separately failed `pure-simulation`. |
| Git messages | A synthetic history with valid feat, docs and refactor commits passed. Adding an invalid commit followed by a valid fix failed with exit 3. Invalid title and squash inputs each failed with exit 3. Restoring valid inputs returned exit 0. |
| Workflow files | A missing job triggered actionlint `job-needs` with exit 1. Replacing an action SHA with a tag triggered offline zizmor `unpinned-uses` with exit 14. |
| Result collection | The PR collector shell returned exit 1 for an empty or cancelled browser result, failed CodeQL and skipped Dependency Review, independently. All successes returned exit 0. |

## Three missed defects

1. Importing Vitest test as another name let a duplicate assertion pass.
2. An additional expect.soft assertion before a direct expect passed.
3. Assigning Math to a variable and calling random on it passed simulation lint.

## Limits

ESLint ran from its API on single-file changes, with about 32 seconds for startup and under 2 seconds per subsequent variant. Dependency-cruiser took 3–9 seconds per run and Vitest 1–6 seconds. Workflow analysis took under 3 seconds per tool invocation. Commitlint used a fresh synthetic Git history and separate subject inputs. These checks do not establish base-branch trust or prove that editing a live PR title or squash message triggers validation. Browser execution, coverage and mutation thresholds, security services, live protection and the remaining milestone audit are separate.

## Independent retest of the proposed fixes

On 22 December the auditor copied only the revised `eslint.config.mjs` and `scripts/behaviour.mjs` into the isolated original tree and reran all 18 lint challenges. **All 18 defects were rejected and all eight clean checks passed.** In particular, the aliased test import and the additional soft assertion each triggered `project/behaviour`. The aliased Math object triggered `no-restricted-syntax`. These results close the three specific findings. The initial 13 non-lint checks were outside this retest. This is not a complete milestone audit.

## Independent local audit of the proposed PR #3 changes

An independent auditor tested a disposable copy of the proposed changes to `86ff5b9`. The environment used a copy of the installed packages, Node 24.24.0, Vitest 5.1.2, fast-check 5.0.1, Playwright 1.66.1 and Chromium 158.0.8127.0. All faults were confined to the disposable copy. Durations include process startup under concurrent workloads.

| Challenge | Clean | Expected and observed failure | Restored |
|---|---|---|---|
| Pay seven extra coins on every resume after landing | 8 passed in 4.18 s | Both the reward regression and the property failed, exit 1 in 3.27 s | 8 passed in 5.18 s |
| Count every paused step | 8 passed in 5.18 s | Both the recorded clock replay and property failed, exit 1 in 6.43 s | 8 passed in 8.15 s |
| Break a page title on the first attempt only | 1 passed in 4.32 s | Retry passed, but Playwright reported one flaky test, retained its failure trace and exited 1 in 7.67 s | 1 passed in 3.81 s |
| Hide the rendered lake while leaving the ready status intact | 1 passed in 10.98 s | The portrait screenshot comparison rejected 260,555 changed pixels, exit 1 in 11.25 s | 1 passed in 9.65 s |

The first reward trial exposed a bug in how the tests handled promises. Vitest counted the property as passed and separately reported an unhandled rejection. The named regression still failed. The three initial runs took 2.06 s, 3.92 s and 1.04 s. The staged fix awaits both fast-check assertions. The auditor exported those updated files and repeated the trials shown in the table. Each property now failed within its own test, with no unhandled rejection or false alarm.

- **Reward replay.** The session uses seed 417. The property uses 500 examples with seed 1492. The first example failed and shrank once to path `0:0` and counterexample `[[]]`. The empty generated list still runs `hook → resume → land → reload → resume`. The permanent regression `Given_LandedFish_When_ResumingAndLandingAgain_Then_TheRewardIsUnique` also tries a pause, a second resume and landing again. It reported 31 coins instead of 17 with the single journal entry unchanged.
- **Clock replay.** Seed 1234 failed on the first case and shrank twice to path `0:0:0` and `[0,1]`, one paused step starting at tick zero. The recorded replay ended at tick 8 instead of 6.
- **Browser retry.** A temporary standalone page used the repository's portrait configuration with web servers omitted and one retry explicitly enabled. The first attempt returned "Broken" instead of "Ready". The retained 5,105-byte ZIP passed an integrity check and its recorded trace contained the incorrect title. This verifies local failure handling. Hosted artifact upload still needs live evidence.
- **Visual comparison.** A local Vite build passed in 1.16 s. The preview servers used isolated ports 4279 and 4289. The auditor temporarily set the canvas opacity to zero in the built HTML. The tracked portrait image stayed unchanged throughout. The test ran at 390 × 844 with software rendering. This does not establish phone performance, landscape coverage or compatibility with the hosted browser.

These tests use a synthetic encounter and emulated browser. They establish local behaviour only. No live settings were changed. Real phone tests are pending.
