# Milestone 2: Greenwood Lake verification

Recorded 2 January 2027. This is an environment preview, not the first
playable fishing experience. The final reviewed feature tree on main is
`1fab14b5d4455ca77f8a408cbcca1728403550e6`, at merge commit
`12df2345500ddb59a79ef330cdd312a4af04b656`. Formal completion requires
this documentation to merge and its own post-merge verification to pass.

## Delivery

- [2.1 #33](https://github.com/CallumWilkinson/fishing-game/pull/33):
  original perspective lake, dock, forest, shoreline and rod; the foundation
  fixture and coverage were retained separately from production.
- [2.2 #36](https://github.com/CallumWilkinson/fishing-game/pull/36):
  animated water and vegetation, cyclic lighting, interruption handling and
  original ambient audio.
- [2.3 #40](https://github.com/CallumWilkinson/fishing-game/pull/40):
  four graphics profiles, automatic and manual quality, adaptive scaling,
  battery mode, motion controls and mobile layout.
- [2.4 #41](https://github.com/CallumWilkinson/fishing-game/pull/41):
  six production day/night reference images across three viewports and
  visual acceptance tests. Existing foundation references remain unchanged.

PR #41's exact head was `b6abd98cd667546cf3801c11cdc007a12216b3a0`.
The independent review inspected the images, coverage and changed files.
The [trusted scan before approval](https://github.com/CallumWilkinson/fishing-game/actions/runs/53229724574)
rejected this exact protected head; after all three owner approval signals,
the [trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/53230063866)
accepted it. The scan's unrelated stale Dependabot errors do not establish
an external-origin-only rejection. The
[PR run](https://github.com/CallumWilkinson/fishing-game/actions/runs/53229659596)
passed browser, quality-gate, both CodeQL analyses and Dependency Review.
The separate current native CodeQL verdict also passed. The squash merge matched the reviewed
tree, the branch was deleted, and
[main verification](https://github.com/CallumWilkinson/fishing-game/actions/runs/53230916012)
passed the applicable jobs. Dependency Review correctly skipped the main
push, not the PR. The non-owner machine identity had write but not admin access;
Protect Main remained active with no bypass.

## Independent acceptance

The independent auditor inspected production captures and independently
challenged the existing gates in disposable exact-tree copies. The complete
local shared check passed: 139 policy tests, 130 unit tests, 100% simulation
line and branch coverage, 95.21% mutation score and 168 browser tests. The
actual hosted main run corroborated the unit, browser, mutation and download
results. Both dependency audits reported zero vulnerabilities.

| Criterion | Observed evidence                                                                                                                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M2-A01    | Genuine perspective scene inspected at 390×844, 844×390 and 1280×720; six actual day/night images matched pinned references byte for byte.                                                                                                                          |
| M2-A02    | Fixed-phase rendered motion changed 35,521 / 57,958 / 164,459 pixels in portrait, landscape and desktop; dock and sky remained stable. Separate water/vegetation faults rejected.                                                                                   |
| M2-A03    | Dawn, day, dusk and night visually distinct; continuous blends and 60-minute wrap verified, including exact wrap images.                                                                                                                                            |
| M2-A04    | Hidden 610,000 ms interval resumed with 1–3 active seconds; stale callbacks and clock reset fault rejected. No simulation advancement from rendering.                                                                                                               |
| M2-A05    | Actual WebGL context loss/restoration returns the same fixed-night image and settings through three cycles, bounded resources, one loop and accessible fallback. Wrong-setting restoration rejected.                                                                |
| M2-A06    | Actual orientation/resize tests, retained manual detail controls and fixed-image recovery; focal point visible in all three layouts.                                                                                                                                |
| M2-A07    | Before gesture no context; actual output probe after gesture -32.66 dBFS, mute zero RMS, restored -32.80 dBFS; hidden suspended, same context resumed at -33.00 dBFS. Denial fallback and graph reuse passed.                                                       |
| M2-A08    | All four presets change actual work; shadow, water, reflection and vegetation comparisons, automatic/manual override, adaptive bounds and battery/reduced motion exercised.                                                                                         |
| M2-A09    | Axe day/night/settings, keyboard/touch controls and ten quality changes passed. Missing language and detached volume-label faults independently rejected.                                                                                                           |
| M2-A10    | Actual cold production requests and all tiers, representative day/night phases and viewports within unchanged byte, draw and triangle budgets (below). Wrong CSS MIME and over-budget faults rejected.                                                              |
| M2-A11    | Foundation coverage retained; independently replayed all eight Milestone 1 acceptance scenarios with 23 expected/actual comparisons.                                                                                                                                |
| M2-A12    | Exact feature delivery and local fault/recovery verified; three live isolation evidence limitations explicitly accepted by owner on 2 January for this milestone only. This documentation still requires its own exact review, checks, merge and main verification. |

### Resource measurements

Software Chromium 158.0.8127.0, production scene, fixed reference phases in
portrait, landscape and desktop, actual renderer metrics including all
passes; compressed text counted per file and binary files at original size.
Actual cold requests verified status, MIME, body, origins and no failed
requests or foundation fixture downloads.

| Mandatory measure               | Observed maximum |   Limit |
| ------------------------------- | ---------------: | ------: |
| Startup JavaScript (gzip bytes) |          141,624 | 200 KiB |
| First load (bytes)              |          143,538 |   1 MiB |
| Full download (bytes)           |          143,538 |   8 MiB |
| Draw calls per frame            |               14 |      50 |
| Triangles per frame             |           34,190 |  50,000 |

| Quality | Maximum draws | Maximum triangles |
| ------- | ------------: | ----------------: |
| Low     |            12 |            22,734 |
| Medium  |            12 |            27,040 |
| High    |            13 |            33,070 |
| Ultra   |            14 |            34,190 |

The current conservative full-build byte measure applies to first and full
download. No budgets changed. These are emulated-browser measurements, not
physical-phone FPS or subjective audio-quality certification. Phone testing
and listening remain Milestone 3 follow-up.

## Gate fault and recovery audit

The fresh independent audit ran 30 targeted local gate challenges with clean,
single-fault and restored cases; every clean/restored case exited zero and
every fault exited nonzero. The raw private evidence includes individual
commands, outputs, wall times, exact reports and screenshot comparisons.
No diagnostic fault was merged.

- Typing, formatting, architecture, unused code, required suites, assertion
  count/execution, coverage, assets/provenance, commit messages, immutable
  workflow refs, actionlint, protected-path and stale-review/owner-label
  policy, and inert synthetic secret detection each rejected its fault.
  Simulated coverage fell to 76.99% lines and 82.63% branches. Separate
  geometry and download faults exceeded the existing limits.
- Actual browser clean targeted runs passed five cases in 16.454 s and
  restored five in 16.389 s. Individual faults were rejected: changed sun
  image (2,348 pixels, 7.350 s), missing language (5.365 s), wrong restored
  graphics (7.538 s), frozen motion (7.057 s), wrong CSS MIME despite HTTP
  200 (4.400 s), and detached volume label (3.570 s; separate clean/restored
  runs 5.546/3.433 s). Exact screenshot tolerance stayed zero.
- Actual targeted Stryker run: six killed, then six survived, then six killed;
  scores 100% / 0% / 100%, exits 0 / 1 / 0, 14.086 / 14.123 / 13.815 s.
  This is isolated mutation evidence, not a claim that the entire suite
  scored 0%. The unchanged full score was 95.21%. Separate cloned report
  probes rejected ignored/runtime-error/missing mutation reports and
  empty/failed/missing required unit and browser results; restored passed.
- The actual aggregate shell rejected cancelled browser, skipped CodeQL and
  failed dependency results separately and accepted all-success restoration.
  This is local aggregate evidence, not the native GitHub rule.
- Fresh actual npm advisory challenge used only temporary package/lock
  metadata, never installed or executed the dependency: clean 0 vulnerabilities
  (10 s, exit 0); isolated known vulnerable metadata 1 high (4 s, exit 1);
  restored byte-identical metadata 0 vulnerabilities (3 s, exit 0).
  This is local real advisory rejection/recovery, not a hosted Dependency
  Review fault trial.

No false alarms in these isolated local trials were observed. The unrelated
Dependabot scan errors are real stale-base failures, not a false acceptance
or isolated external-origin test. Raw report integrity and matched hashes
were verified before archiving.

## Owner decision and outstanding live evidence

On 2 January 2027 the owner expressly accepted the following three
**audit-evidence limitations for Milestone 2 only**. They are not a waiver of
any required check, an approval to weaken the rules, or a precedent for
later audits.

| Outstanding evidence                                       | What was verified instead                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Isolated native CodeQL missing/stale result enforcement    | Active native high-or-higher/error rule, both analyses and separate current verdict passed. The non-owner rulesuite event endpoint returned 403; historical M1 stale rejection also had other pending checks. Local aggregate rejects skipped CodeQL.                            |
| External-origin-only rejection                             | Current ordinary/protected trusted results, local origin policy tests and read-only comparisons. At feature main `12df2345`, all four open Dependabot PRs were same-repository and diverged, four commits behind and one ahead of main; stale-base errors do not isolate origin. |
| Fresh hosted Dependency Review negative and clean recovery | Current exact hosted positive and real local npm negative/recovery. M1's actual hosted metadata-only negative and restoration remain historical evidence, not fresh M2 trials.                                                                                                   |

Every actual mandatory PR merge check passed on the delivered feature head.
Do not merge any future PR on missing, stale or failed required results.
The review and status-source/commit-scoped limitations remain. No protected
control, threshold, dependency, setting or permission changed in this closeout.

The owner previously deferred planning an isolated trusted GitHub App or
merge controller until formal Milestone 3 closeout, or earlier before
external contributions, formal public release or a material protection
anomaly. The separately authorised automatic development playtest is not a
formal release or permission to accept external changes.

| Follow-up                                                                                 | Responsibility and timing                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Isolate the three live evidence cases and address stale Dependabot/provenance limitations | Delivery agent and owner; revisit at formal M3/controller closeout, earlier before external contributions, formal release or protection anomaly. Use safe authorised disposable diagnostics; no weakening or merge of faults. |
| Dedicated trusted controller planning, cost and permissions                               | Owner and delivery agent at formal M3 closeout, or earlier safety trigger; separate approval before setup or spending.                                                                                                        |
| Physical handset performance, orientation, touch, recovery and subjective audio           | Owner and delivery agent during Milestone 3 acceptance.                                                                                                                                                                       |
| Closed historical diagnostic branch cleanup                                               | Delivery agent or owner when an authorised deletion route is available; never merge the probes.                                                                                                                               |

## Efficiency

Reused the existing recovered exact-tree full check and independent raw
reports rather than repeating the 168 browser tests for the audit. Local
fault challenges were scoped to the relevant gate; the 100/0/100 mutation
probe tested six scored mutants instead of repeating the entire mutation
run three times. Saved a single verified private evidence archive (238
entries) and retained the recovered bundle rather than recreating the
implementation. Actual AI-credit usage is unmeasured. Exact fresh hosted
checks remain required for this documentation delivery.

After this documentation merges and main verification passes, the next
authorised prerequisite is the separately reviewed automatic GitHub Pages
development playtest of verified main builds. No later gameplay is part of
this closeout.
