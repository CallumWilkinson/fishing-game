# Foundations progress

**Milestone 0 is complete.** The owner-approved closeout merged and main
passed. Milestone 0.1 adds separate identities and tested owner-only approval.
Routine agent-led squash merges resume only after the protected Milestone 0.1
closeout merges, main passes and all AI credential separation is verified,
within approved milestones and subject to every existing merge condition.
Gameplay and deployment require separate approval.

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

## Final verification on 23 December 2026

- [Final main build](https://github.com/CallumWilkinson/fishing-game/actions/runs/51022727745)
  passed all 78 tests. The full [audit](foundation-audit.md) records both
  the fault trials and their recovery results.
- The [approval expiry trial](https://github.com/CallumWilkinson/fishing-game/pull/7)
  demonstrated that an owner-approved protected change is rejected after
  its head changes, even with the other checks green.
- The ordinary-source scanner trial produced a High CodeQL finding and a
  separate failed CodeQL verdict despite all other required checks passing.
  GitHub marked the ready PR blocked. The scanner's unresolved discussion
  was an additional possible blocker. New heads also lacked previous
  results. The missing and outdated result trials could not isolate the
  scanning rule from every other pending check without changing the
  protections. The restored revision passed CodeQL, Dependency Review and
  the trusted scan. PR #7 was closed unmerged while its browser job was
  still running; the [restored workflow](https://github.com/CallumWilkinson/fishing-game/actions/runs/51147106820)
  subsequently completed successfully, including the browser job and quality-gate.
- The scheduled trusted scan ran on main. Automatic deletion of merged
  branches is enabled. The weekly advisory workflow ran successfully in
  its PR, but its first weekly scheduled execution is still pending
  (next expected 29 December). No automatic Codex review has been observed
  on a ready PR. Independent reviews are recorded separately.

## Owner-approved closeout on 23 December 2026

- [Final audit PR #8](https://github.com/CallumWilkinson/fishing-game/pull/8)
  merged as `ee3cc95`. The [post-merge run](https://github.com/CallumWilkinson/fishing-game/actions/runs/51148513955)
  passed the browser, CodeQL and quality-gate jobs. Dependency Review was
  correctly skipped on the main push.
- The owner accepted the remaining CodeQL audit-evidence gap and authorised
  routine agent-led merges of ordinary changes after this decision merges and
  main passes. See [decision 0004](adr/0004-foundation-audit-acceptance.md).
  No repository settings, security gates, thresholds or owner-approval controls
  are changed. The live ruleset still requires all three named checks, resolved
  discussions, current CodeQL protection, squash and no bypasses.

## Remaining owner decisions and limitations

- The public repository has no selected licence. Preserve the existing
  copyright position until the owner explicitly chooses a licence.
- Keep publishing disabled until the owner approves a build for Pages.
- The previous shared owner-account limitation is addressed for the verified
  ChatGPT machine identity by the Milestone 0.1 controls below. Verify other AI
  integrations separately. Check exact revision and owner approval immediately
  before merging; do not treat stale success as authority.
- The missing and outdated CodeQL rule has not been isolated independently
  from other required checks. Do not claim every possible bypass has been
  excluded. The owner accepted this one-time audit-evidence limitation.
  Verify current per-PR CodeQL results before every merge and revisit if new
  evidence suggests a protection is failing.
- Real-phone performance and gameplay coverage belong to later milestones.
  The owner will test the first playable version on their own phone.
- Await the owner's approval of Milestone 1 before beginning simulation work.

## Milestone 0.1: security hardening in progress (23 December 2026)

- PR #9 merged as `e50db91e1e1b03ab7a194da80e6d1b877d660b1e`; the post-merge
  foundation run passed. After the temporary visibility change the repository
  is public again, Protect Main is active with the existing check sources,
  CodeQL rule, squash-only and no bypasses; the trusted workflow is active.
- The owner created `callumwilkinson-ai` and invited it as a collaborator.
  GitHub reports write access without admin privileges for the connected user.
  Confirm all AI integrations no longer have owner-user authority.
- The proposed CODEOWNERS and contribution-origin policy require the owner to
  activate native code-owner reviews after installation. The new local policy
  tests cover trusted internal PRs, external PRs, missing origin metadata, other
  identities, revision changes, revoked approval and machine self-approval.
  The independent review identified editable owner comments and machine-restored
  labels as insufficient approval evidence. The revision requires a real owner
  approving review at the current SHA and checks the latest label event actor.
  It also compares immutable commits rather than a mutable PR file list.
  Independent re-review passed the 41 targeted policy tests and reporter syntax.
  Full local checks lack npm dependencies; require the complete hosted suites.
- [PR #10](https://github.com/CallumWilkinson/fishing-game/pull/10) merged as
  the machine account after the independent review, owner approval and all
  required hosted checks passed. Main at `1c8d20c0544c54737f72aa5a103b6857aaae829a`
  passed [post-merge CI](https://github.com/CallumWilkinson/fishing-game/actions/runs/51278040488).
  The owner enabled code-owner review and stale review dismissal, retaining
  zero general required approvals. The active ruleset confirmed these settings.
- Live [ordinary PR #11](https://github.com/CallumWilkinson/fishing-game/pull/11)
  passed all required checks without owner review. Live
  [protected PR #12](https://github.com/CallumWilkinson/fishing-game/pull/12)
  was blocked without approval despite all other required checks passing.
  The [owner-approved scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/51283379784)
  made that exact revision eligible. A harmless new commit dismissed the review
  and the [next scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/51284542031)
  rejected the new head. Both test PRs were closed without merging.
- The external-origin policy has targeted tests; a controlled external PR
  has not been tested live. Verify all AI credential separation and remove
  remaining owner-user authorisations for AI before routine merges resume;
  use only verified non-owner credentials for automated writes.
- **Owner decision, 23 December 2026:** defer the dedicated GitHub App or
  equivalent isolated merge controller. Its absence is a residual security
  limitation, not a waived check. Reconsider at Milestone 1 closeout and each
  later closeout until resolved, or earlier before accepting external
  contributions, public release or a protection anomaly. Continue to verify
  actual workflows, current PR and exact commit evidence before every merge.
  No existing rule, threshold or owner approval requirement is changed.
- Pending: protected closeout approval, merge, successful main verification
  and confirmation of all AI credential separation. Milestone 1 and
  publication still require separate approval.

## Gameplay-test approval refinement (23 December 2026)

The owner approved preparing a narrower approval policy before Milestone 1.
PR #13 merged as `334d109821ca057dc24bff5f4c37b68f5852abf9` and its
[post-merge workflow](https://github.com/CallumWilkinson/fishing-game/actions/runs/51287770377)
passed. The owner confirmed that ChatGPT and Codex were removed from the
personal account's authorised GitHub and OAuth apps. The live ChatGPT
connection was rechecked as the machine user with push access and no admin.
This is owner-attested private-account evidence. The additional merge
controller remains deferred and Milestone 0.1 is complete.

The proposed refinement allows adding or modifying dedicated gameplay tests
with independent review and all existing gates. Foundation suites, test
infrastructure, configs, baselines, gate scripts and file removal or rename
remain protected. Weakening behavioural coverage requires owner approval
based on independent review. The trusted guard uses metadata and cannot
automatically judge the semantics of an edited assertion.
The change extends suite-execution checks to newly added gameplay suites.
This policy revision requires exact-head owner approval and successful hosted
checks before merge. Verify the new behaviour with disposable live PRs
after installation. No gameplay implementation or publication is authorised.

### Gameplay-test approval refinement verified

- [Protected PR #14](https://github.com/CallumWilkinson/fishing-game/pull/14)
  merged as `3a1a6fc4331097940ee9dbc43a1597f51f8e97b6` after the
  independent review, 77 local Node tests, eight Vitest tests and mutation
  checks, owner approval of the exact revision and all required hosted
  checks. Automatic Codex review completed without findings for the head.
  The [post-merge run](https://github.com/CallumWilkinson/fishing-game/actions/runs/51294190141)
  passed and main remains protected.
- [Ordinary test PR #15](https://github.com/CallumWilkinson/fishing-game/pull/15)
  ran nine Vitest tests and 54 browser tests, including the new unit and
  browser suites in all applicable projects. All required hosted checks
  passed and GitHub reported a clean merge state without owner approval.
- [Protected foundation test PR #16](https://github.com/CallumWilkinson/fishing-game/pull/16)
  passed the other hosted checks but requested owner review and was blocked.
  The [trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/51294921053)
  on main accepted PR #15's exact revision and rejected PR #16's. Both
  trials were closed without merging.
- The gameplay-test policy is active. Ordinary test additions and edits can
  accompany gameplay within an approved milestone. Deletion, rename,
  protected paths and semantic weakening still require owner approval.
  Manual scans were needed because scheduled scans have been irregular.
  The dedicated merge-controller follow-up remains outstanding. Milestone 1
  and publishing still need separate approval.

## Milestone 1: fishing simulation (approved 23 December 2026)

The owner approved the simulation milestone. Public deployment, changes to
protected controls, and Milestone 2 remain outside that approval.

### Cast, wait and strike

- The fixed-step simulation supports charged casting, aim, one seeded bite
  delay per cast, an adjustable strike window, misses, immediate small fish
  catches and large fish hook-up. Actions retain their order within each step.
- The gameplay suite independently checks the 300–1200 step waiting bounds,
  full power after 60 steps, valid and expired strike boundaries, two reaction
  windows, distinct catch identities and replay equivalence across batches.
- Fight mechanics and interruption restoration are subsequent changes.
  No gameplay presentation or physical-phone performance is claimed here.

- [PR #18](https://github.com/CallumWilkinson/fishing-game/pull/18) merged as
  `b6ca69ae49c6c3a23b010b1c6f1068824800132c` after fresh independent review
  and re-review. The reviewer reproduced a mutable recorded-input defect, which was
  corrected before merge. The [hosted PR run](https://github.com/CallumWilkinson/fishing-game/actions/runs/51300204049)
  passed 77 policy tests, 33 unit tests, 51 foundation browser tests and
  96.61% mutation score. Both CodeQL analyses, the separate alert verdict,
  Dependency Review and the [trusted exact-head verdict](https://github.com/CallumWilkinson/fishing-game/actions/runs/51300834246)
  passed. No advisory Codex review was observed. The slower duplicate local
  mutation run was stopped after hosted verification. The feature branch was
  deleted and [main passed](https://github.com/CallumWilkinson/fishing-game/actions/runs/51301462393).

### Fight the fish

The large-common encounter uses integer simulation units, seeded alternate
runs and rests with varying durations and directions, reeling and steering.
A line break at tension 100 or escape after 120 slack steps takes priority over
landing. Landing requires empty stamina and distance at most 20 units.
These values are starting balance measurements, not physical units or final
phone-playtested tuning.

The same seed (`2083511908`) and hook at active tick 600 produce these replays:

| Player actions                                           | Result     | Active fight duration |
| -------------------------------------------------------- | ---------- | --------------------- |
| Hold reel through the run                                | Line break | 144 steps (2.40 s)    |
| Never reel                                               | Escape     | 154 steps (2.57 s)    |
| Reel during rests, release and counter-steer during runs | One catch  | 404 steps (6.73 s)    |

For the 80-step first run, opposing the fish loses 80 distance units instead
of 240 when steering with the fish, with identical reel inputs. Six other
seeded controlled-pressure replays land in 337–404 steps (5.62–6.73 s).
The tests check exact boundary steps, both simultaneous loss/landing cases,
replay batching, one award, and clean recasting after a lost fish. The
existing large-hook test preserves its original behaviour checks while also
checking the real fish's state and movement. No presentation, storage or
phone playtest claims are made.

The independent review found that the successful replay could accept a
duplicate catch event despite a correct catch ledger. The regression now
compares the exact complete event sequence, as well as the ledger. The
second-cast expected bite and hook timing is independently specified.

The subsequent advisory Codex review reproduced state advancement and escape at
a paused tick. A paused clock now ignores gameplay commands; two regression
tests reproduce the original failure and verify state and events remain unchanged.
Explicit pause/resume commands and storage restoration follow in PR 3.

- [PR #19](https://github.com/CallumWilkinson/fishing-game/pull/19) merged as
  `344675286cd66bf7bde2213472080df823a42882`. The revised
  [PR run](https://github.com/CallumWilkinson/fishing-game/actions/runs/51473355886)
  passed 77 policy tests, 50 unit tests, 100% lines and branches, 95.68% mutation
  score, 51 browser cases, both CodeQL analyses and the separate alert verdict,
  Dependency Review and both dependency audits. The advisory pause finding
  was fixed, independently re-reviewed and resolved; the
  [exact-head trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/51474030005)
  passed. Main matched the reviewed tree, the branch was deleted, and
  [post-merge main verification](https://github.com/CallumWilkinson/fishing-game/actions/runs/51478563408)
  passed.

### Recover an interrupted attempt

Pause and resume are ordered simulation commands. Gameplay commands while
paused cannot change the tick, fish, random state or catch ledger. A separate
version-one fishing checkpoint retains the complete simulation state with
strict structural, range, timing and ledger validation. The existing
version-one clock save remains unchanged.

The recovery tests use seed 2083511908. The last valid bite step is 719.
Restore a paused bite after 1500 attempted steps and ten simulated seconds of
browser time away: the same strike lands at step 719. Pause a large-fish fight
at step 718, immediately before its direction change. After reload and resume
the next movement event is still step 719 and the fish lands at step 1004.
Restore a small catch at step 600 and resume twice: the next small catch at
step 986 has ID 2, distinct from the original ID 1. The test award ledger
counts catch events without introducing a game economy.

The protected shared recovery fixture delegates validated clock and fishing
checkpoints to the same IndexedDB transaction mechanism in separate slots.
The new gameplay suite runs real page reloads and WebGL context loss/restore
with the existing lake renderer, and tests invalid imports and aborted writes.
The original foundation suites and baselines are unchanged. This is test
storage, not the final player-facing automatic save system. Browser emulation
does not establish physical phone recovery or performance.

A deterministic fast-check property (seed 41935, 40 generated multi-cast
sequences) checks an independent active-step and catch-ID model, missed strikes,
landings, line breaks, escapes and repeated interrupted resumes. Checkpoint
validation rejects unsupported, partial, contradictory and out-of-range data.

The independent review also reproduced unrepresentable integer timers, an
impossible cast charge and contradictory first-rest fight values in malformed
checkpoints. Validation now reserves safe integer headroom, checks charge
increments against the release step and bounds the fish's first rest.

- [PR #20](https://github.com/CallumWilkinson/fishing-game/pull/20) merged as
  `d09cacf33fa774d23302ae13f7715a3ef0bcbcdb` after exact-head owner approval of
  the protected recovery fixture and independent review. [Hosted PR run](https://github.com/CallumWilkinson/fishing-game/actions/runs/51484954177)
  and [main verification](https://github.com/CallumWilkinson/fishing-game/actions/runs/52404718419)
  passed: 77 policy tests, 98 unit tests, 100% simulation lines and branches,
  95.21% mutation score, 69 browser cases, both dependency audits, both CodeQL
  analyses and all applicable required checks. The [exact-head trusted scan](https://github.com/CallumWilkinson/fishing-game/actions/runs/52404528573)
  accepted the owner-approved revision. Main matched the reviewed tree, the
  feature branch was deleted, and advisory Codex review completed without findings.

### Milestone 1 acceptance and independent audit

All eight independently executed acceptance replays passed on the merged
simulation tree. See the [Milestone 1 audit](milestone-1-audit.md) for exact
inputs and timelines, deliberate gate faults and recovery, follow-up debt,
and actual hosted evidence. The same hooked fish breaks the line at 2.40 s,
escapes at 2.57 s, or lands at 6.73 s with controlled reeling and counter-steering.
Interrupted bite/fight and result restoration reproduced uninterrupted results
and preserved unique catch rewards. These are simulation and emulated-browser
results, not a shipped UI, physical phone playtest or production save system.

Both disposable hosted audit PRs (#25 and #26) were closed unmerged after
rejection and clean recovery. GitHub blocked the docs-only new scanner head
while results were pending, even though the previous head passed. The owner
accepted the narrow missing/stale native CodeQL isolation evidence gap on
29 December 2026 for this milestone only. All mandatory merge gates remain
unchanged; no later audit or merge is excused. The owner also retained advisory
Codex reviews alongside independent reviews and deferred a dedicated trusted
merge controller until Milestone 2 closeout, or sooner before external
contributions, publication or a protection anomaly.

This evidence record is the final documentation delivery. Milestone 1 is
formally complete only after this documentation merges and its main verification
passes. Milestone 2 and publication are not approved.

## Milestone 2: Greenwood Lake environment

The four environment stages have been delivered: the original perspective
lake and preserved foundations (#33), animation and ambient audio (#36),
adaptive graphics settings (#40), and visual acceptance (#41).

The final feature merge is `12df2345500ddb59a79ef330cdd312a4af04b656`.
[Post-merge CI](https://github.com/CallumWilkinson/fishing-game/actions/runs/53230916012)
passed. The exact local check passed 139 policy tests, 130 unit tests,
100% simulation line/branch coverage, 95.21% mutation and 168 browser tests.
The maximum observed production frame used 14 draws and 34,190 triangles;
the compressed startup JavaScript was 141,624 bytes. All approved budgets
remain unchanged. Physical handset performance belongs to Milestone 3.

The [independent Milestone 2 audit](milestone-2-audit.md) records acceptance,
fault and recovery trials, exact evidence, follow-up responsibilities and
the owner's 2 January 2027 acceptance of three isolated live audit-evidence
limitations for this milestone only. No required security check is waived.
Formal Milestone 2 completion requires this final documentation to merge
and its own post-merge verification to pass. The next separately authorised
prerequisite is automatic GitHub Pages development playtest delivery;
no later gameplay has been delivered in this milestone.

## Automatic development playtest

The owner authorised GitHub Pages for tested main builds on 2 January 2027.
This infrastructure change does not deliver additional gameplay or authorise
a formal release. The owner also approved staged acceptance: verify the
production deployment and origin data preservation now, actual player save
preservation from Milestone 3.3, and production PWA/offline upgrades from
Milestone 4.4. All existing fixture tests, quality and security gates remain in
place. See [owner setup and live verification](repository-settings.md#github-pages-development-playtest).
The Pages URL is not verified until an actual main deployment and its live
build revision and browser smoke checks succeed.
