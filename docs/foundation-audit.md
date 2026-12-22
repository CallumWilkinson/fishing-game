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

## Follow-up review of assets and test reports

- An uncompressed triangle passed the first structural check by declaring a compression extension without using it. The updated checker rejected the same model and accepted the five original asset records. It checks references to mesh and texture compression. Real model decoding still needs verification when production models exist.
- The report checker rejected a missing portrait group and an empty unit suite in isolated reports. It also passed on real results from six browser tests across the three viewports and the eight unit tests.
- The [first hosted run of the new report checker](https://github.com/CallumWilkinson/fishing-game/actions/runs/50932382992/job/157227923141) stopped at Knip because the new script was called only from Bash. Exposing the same command through npm made both Knip and the checker pass locally without an exclusion.
- An advisory ESLint run on the fixture source at complexity 15 and nesting depth 4 produced no warnings. The thresholds remain advisory. See the local Lighthouse measurements below. Production duplication reporting is deferred until there is meaningful gameplay code to compare.

## Final revision fault trials

The independent auditor tested tree `74de5fed53ce8d627c5773848f6fb3422d9554c8`
(PR #3 at `e66956a`) in a disposable archive. The clean build measured
130,802 bytes of gzip JavaScript and 131,830 bytes in total. The same
checker passed before and after the faults (0.169 and 0.422 s).

| Fault | Observed rejection |
|---|---|
| JavaScript grows to 340,885 bytes | Oversized startup JavaScript, 0.746 s |
| Initial download grows to 1,180,406 bytes | First load limit, 0.216 s |
| Total download grows to 8,520,438 bytes | Total limit, 0.243 s |
| Remove required asset record | Missing origin/licence, 0.533 s |
| Invalid glTF | Invalid or empty model, 0.827 s |
| Empty the clock mutation list | No tested mutations, 0.325 s |
| Insert a synthetic secret into disposable source | Gitleaks reported one finding, 3.06 s |

Each challenge exited 1. Clean asset, mutation-report and secret scans
passed before and after. These trials did not alter the proposed PR.
The full hosted workflow at the same revision passed. The clock reports
100% line/branch coverage and 100% mutation score (7 killed, 6 rejected by
the type checker). These figures cover the fixture, not a future game.

The auditor also ran the following isolated challenges against the same
tree. All clean checks passed before and after.

| Control | Deliberate fault and rejection | Clean / bad / restored runtime |
|---|---|---|
| TypeScript | String assigned to number rejected with TS2322 | 15.27 / 9.63 / 11.92 s |
| Prettier | Incorrect spacing rejected | 11.02 / 6.68 / 10.04 s |
| Knip | Unreachable source file reported as unused | 51.59 / 6.93 / 4.35 s |
| Vitest coverage | New untested branch dropped lines to 60% and branches to 66.66%; both required thresholds failed | 41.73 / 8.99 / 6.53 s |
| Frame limits | Actual test assertion passed synthetic telemetry at 50 draw calls and 50,000 triangles, rejected 51 calls and 50,001 triangles individually | Synthetic telemetry, not a live render |

The coverage challenge recovered to 100% for both lines and branches.
The owner confirmed the blocked merge and GitHub reported PR #3 blocked
after reopening. Hosted trials of missing, outdated and above-threshold
CodeQL results, a known dependency advisory and approval withdrawal are
still open. Never merge a bad revision to obtain evidence.

The isolated weak-test mutation trial generated 13 mutants and passed
all eight weakened tests on its initial run, but timed out at 105.16 s
(exit 124) before scoring the mutants. The independent auditor repeated
the trial with more time and the same 80% threshold. Weakening three
assertions let all eight ordinary tests pass while three of seven scored
mutations survived. Stryker correctly failed in 150.62 s at 57.14%
(exit 1). Six mutants failed compilation and did not count towards
the score. After restoration, all eight ordinary tests passed and
the local clean run killed all seven scored mutations in 105.88 s
(exit 0). This matches the hosted score of 100%.

## Advisory mobile startup measurements

Lighthouse CI 0.18.0 ran Lighthouse 13.9.0 three times on the built lake
at the repository subpath on localhost. Chromium 158 used software WebGL
and Lighthouse simulated mobile throttling. These local measurements ran
alongside the mutation audit. The last two runs warned about a slow host CPU.

| Run | Performance score | Largest contentful paint | Total blocking time |
|---|---:|---:|---:|
| 1 | 61 | 1.48 s | 8.16 s |
| 2 | 62 | 1.28 s | 7.60 s |
| 3 | 61 | 0.91 s | 11.90 s |

The first two final screenshots show a rendered lake with the ready
message. The third still shows “Preparing the scene…” over an empty
canvas despite its fast paint time. This run did not capture a ready lake.

After the mutation audit finished, three repeat runs used the same
settings. All three final screenshots showed the ready lake, and
Lighthouse returned no run warnings.

| Repeat | Performance score | Largest contentful paint | Total blocking time |
|---|---:|---:|---:|
| 1 | 69 | 0.86 s | 3.36 s |
| 2 | 65 | 0.96 s | 7.43 s |
| 3 | 70 | 0.84 s | 2.31 s |

Blocking time remained high and variable even after the other job stopped.
Profile startup and measure time to the first usable frame on a physical
phone. These paint timings and software-rendered results cannot establish
real-device responsiveness or frame rate. Raw Lighthouse reports stayed local.

## Independent audit after the merge

The [main run](https://github.com/CallumWilkinson/fishing-game/actions/runs/50990873502)
for `24f2af6` took 95 seconds from start to last update. Its Git tree
`74de5fed53ce8d627c5773848f6fb3422d9554c8` matched the local archive.
The auditor read the job logs. All 19 Node tests, eight Vitest tests and
51 browser tests passed. The fixture reached 100% line and branch coverage,
seven killed mutations and six compile errors. Both CodeQL analyses uploaded
results and the quality check passed. Dependency Review was skipped on the
push as specified. [PR #3](https://github.com/CallumWilkinson/fishing-game/pull/3)
had a successful Dependency Review and a separate CodeQL verdict reporting
no new alerts. The active [ruleset](https://github.com/CallumWilkinson/fishing-game/rules/30103633)
listed all three required status checks, CodeQL protection and no bypasses.

All faults below ran in disposable archives. Durations are wall times during
other local checks. Each fault in the table exited 1 and each clean run
exited 0. Rows with the same clean and restored times share a baseline.

| Challenge | Observed reason | Clean / fault / restored (s) |
|---|---|---|
| Reference an absent module from the HTML page | Vite could not resolve the entry | 3.47 / 1.57 / 4.88 |
| Add a V8 exclusion | Opt-out guard in the shared script | 0.050 / 0.020 / 0.036 |
| Disable Stryker in source | Same guard | 0.050 / 0.147 / 0.036 |
| Add a TypeScript suppression | Same guard | 0.050 / 0.044 / 0.036 |
| Empty the session test file | Required suite missing | 0.056 / 0.025 / 0.054 |

The auditor ran the original Bash guard sections in isolation. A separate
offline test called the original status reporter with simulated GitHub
responses. It posted success to the approved head (47 ms), failure to a new
head with the previous approval (15 ms), failure after removing the label
despite a prior success (3 ms), then success after restoration (2 ms).
These simulated responses cannot establish live GitHub behaviour.

The actual GitHub scans on PR #3 recorded
[failure](https://github.com/CallumWilkinson/fishing-game/actions/runs/50754334953/job/157371950549)
and then
[success](https://github.com/CallumWilkinson/fishing-game/actions/runs/50754334953/job/157420423017)
on identical head `e66956a` and base `82b960b` after owner approval. The
[PR run](https://github.com/CallumWilkinson/fishing-game/actions/runs/50975665305)
reported no newly introduced vulnerable dependencies at Low or higher.

### Browser fault trials after the merge

The local test used Chromium 158.0.8127.0, software WebGL and the 390 × 844
portrait project on separate localhost ports. The first launch could not
find Vite on the command path. The auditor fixed the local PATH and
repeated the trials. The 12 selected tests passed before (86.12 s) and
after (55.06 s) the faults. They included interrupted storage operations,
invalid imports, migration, offline restart, accessibility and graphics
recovery. Each single fault failed the intended assertion with exit 1.

| Fault in the disposable copy | Observed result | Seconds |
|---|---|---:|
| Remove the HTML language | axe reported `html-has-lang` | 22.33 |
| Permit negative clock ticks | An invalid import replaced tick 50 with −1 | 19.24 |
| Ignore the simulated write abort | Tick 42 replaced tick 14 without an error | 20.29 |
| Read the current slot during backup recovery | Recovery returned tick 38 instead of 33 | 11.02 |
| Omit the missing module from the failed-update scenario | The incomplete worker displaced the active version | 18.85 |

These results cover fixtures in an emulated browser. The graphics test
compares the lake before and after context restoration. The separate
encounter tests check fish and reward continuity.

### Combined interruption and dependency trials

In a disposable build, the auditor wired the encounter fixture to real
WebGL loss and restoration events. The extra test harness paused, attempted
one step while paused, reloaded the fixture and resumed. It checked the
restored canvas against the original and verified that fish 17, tick 1,
tension 1 and stamina 19 survived. Two landing attempts across a reload
left one journal entry and 17 coins. Changing the reloaded fish to 92
failed the assertion. Clean, fault and restored builds with their portrait
test took 36.69, 40.86 and 26.67 seconds. The harness ran only in the audit.
Repeat this check on the actual game once its encounter logic exists.

A separate directory contained only copies of the npm manifest and lockfile.
With `npm audit --package-lock-only --ignore-scripts`, the baseline passed
in 8.94 seconds. Adding only metadata for lodash 4.17.20 produced one High
result in 6.96 seconds (exit 1), including
[GHSA-35jh-r3h4-6jhm](https://github.com/advisories/GHSA-35jh-r3h4-6jhm).
Restoring both files yielded zero findings in 9.08 seconds. No package
was installed or executed. GitHub Dependency Review requires separate
hosted evidence.

## Hosted checks on 22 December 2026

The [disposable draft #5](https://github.com/CallumWilkinson/fishing-game/pull/5)
targeted main at `24f2af6`. Each revision started from the same clean
tree with one isolated trial. None of the deliberate failures belong on
main. The [specification](https://github.com/CallumWilkinson/fishing-game/actions/runs/51004584999)
and [documentation](https://github.com/CallumWilkinson/fishing-game/actions/runs/51004685519)
runs passed the shared jobs on that base before the trials.

| Trial | Expected and observed result |
|---|---|
| [Browser retry](https://github.com/CallumWilkinson/fishing-game/actions/runs/51004821284/job/157466353200) at `f4fcb5e` | The three original failures passed on retry. Playwright reported three flaky tests alongside the 51 passing tests. The job and quality-gate failed. GitHub retained the diagnostic traces in artifact 17523538649 (12,262 bytes, five-day retention). |
| [Advisory comparison](https://github.com/CallumWilkinson/fishing-game/actions/runs/51005170775/job/157467519112) at `6fd8b2e` | Dependency Review identified GHSA-35jh-r3h4-6jhm and other advisories in a nested lockfile. The root dependencies stayed unchanged. The affected package was never installed. Only Dependency Review and the aggregate failed. |
| [CodeQL result](https://github.com/CallumWilkinson/fishing-game/runs/157468875663) at `71b222c` | An uncalled example escaped only the first quote. The [analysis jobs and quality-gate](https://github.com/CallumWilkinson/fishing-game/actions/runs/51005508017) succeeded, but the separate verdict failed with one High security finding. GitHub reported the PR blocked. |

GitHub initially reported one missing JavaScript/TypeScript configuration
while the Actions analysis was available on `71b222c`. The neutral result
could not authorise a merge. The previous revision's clean scan did not
provide a current verdict. The draft and outstanding file check were
additional blockers, so the aggregate blocked state cannot prove that
the scanning rule alone prevented a merge. No merge was attempted.

The browser retry, dependency and static-analysis workflows took 97, 99
and 105 seconds respectively, from creation to last update. The last
workflow was green despite the High finding. Checking only the aggregate
would have missed it.

### Title and report trials

The [title check](https://github.com/CallumWilkinson/fishing-game/actions/runs/51005887376/job/157469893861)
passed at `e521e1c` after removing the trial files. Editing the PR title
cancelled that in-progress workflow. The [new title check](https://github.com/CallumWilkinson/fishing-game/actions/runs/51006072041/job/157470695214)
on the same commit rejected the unprefixed title with exit 3, `type-empty`
and `subject-empty`. The commits themselves remained conventional.
After restoration the [same validation step](https://github.com/CallumWilkinson/fishing-game/actions/runs/51006328810/job/157471349741)
passed again on the identical commit. The [restored workflow](https://github.com/CallumWilkinson/fishing-game/actions/runs/51006328810)
ran against a single temporary Markdown file with no trial code or packages.

[Advisory reports #6](https://github.com/CallumWilkinson/fishing-game/pull/6)
at `02a343c` passed the [shared checks](https://github.com/CallumWilkinson/fishing-game/actions/runs/51005790229)
and a [separate reporting workflow](https://github.com/CallumWilkinson/fishing-game/actions/runs/51005790099).
The latter completed in 59 seconds. Chrome 158 ran three Lighthouse
collections and GitHub stored the HTML reports in artifact 17524324254
(281,735 bytes, 14-day retention). The jobs checked both dependency
lockfiles. The weekly trigger can only be verified after installation.
The timing results remain advisory. Local software rendering varied from
4.01 to 8.36 seconds of blocking time in this run, with two slow CPU
warnings. A physical phone still needs testing.

## Live approval and scanner verification on 23 December 2026

The disposable [PR #7](https://github.com/CallumWilkinson/fishing-game/pull/7)
targeted the final installed foundation, `eb1bbf3`. The trusted scan ran
from that main revision. No trial code or protected audit marker was merged.

| Trial | Observed evidence |
|---|---|
| Owner approval | The owner labelled the PR and approved exact head `62dc415`. The [trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/51026049227) posted success for that revision. [All foundation jobs](https://github.com/CallumWilkinson/fishing-game/actions/runs/51025414500) passed. |
| Approval expiry | One harmless change to the protected marker advanced the head to `e68a3f6`. The existing approval was unchanged. The [trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/51119592943/attempts/2) posted failure for the new head while the [foundation jobs](https://github.com/CallumWilkinson/fishing-game/actions/runs/51145836609) and separate CodeQL verdict passed. |
| Missing and outdated scan | Immediately after updating the head to `e68a3f6` and later `0fbd16c`, neither head had any check runs or commit statuses. The previous revision's results did not transfer. CodeQL then queued its own check for the new head. The earlier draft #5 also returned a neutral missing-configuration result. |
| Above-threshold scanner result | `0fbd16c` replaced the protected marker with a small, inert scanner example in ordinary source. It used only a fixed string and did not write to a DOM sink. The [trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/51119592943/attempts/3), [foundation jobs and aggregate](https://github.com/CallumWilkinson/fishing-game/actions/runs/51146561984) and Dependency Review passed. The [separate CodeQL verdict](https://github.com/CallumWilkinson/fishing-game/runs/157956236489) failed with one High finding. After removing draft status, GitHub returned blocked while the other required checks were green. |

GitHub also opened a CodeQL review discussion for the High finding.
Required conversation resolution was therefore another possible blocker
in the ready PR. Missing and outdated results were observed before other
jobs finished, so these observations do not isolate the scanning rule
from every other blocker. The active ruleset requires current CodeQL
results and blocks High or higher security alerts. No failing PR was
merged, no rule was relaxed and no actual merge was attempted on a bad PR.

The final installed [main build](https://github.com/CallumWilkinson/fishing-game/actions/runs/51022727745)
passed the 19 Node guard, eight Vitest and 51 browser tests. It reached
100% fixture line/branch coverage and killed all seven scored mutants.
These are test-fixture figures only. The main branch remains protected.

The clean restoration `ff87289` removed both trial files and left only
one temporary Markdown file relative to main. The
[separate CodeQL verdict](https://github.com/CallumWilkinson/fishing-game/runs/157958289412),
both analysis jobs, Dependency Review and the trusted scan passed. The
scanner discussion was resolved after the example was removed. The
[browser workflow](https://github.com/CallumWilkinson/fishing-game/actions/runs/51147106820)
was still installing Chromium when the draft was closed unmerged.
The source tree is identical to the passing main source tree.
