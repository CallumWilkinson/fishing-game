# Fishing Game

Build an original mobile-first, single-player fishing game. Keep the game in the
browser with local saves, no sign-in, no advertising and no purchases.

## Working agreement

- Get the owner's approval before starting a milestone. Use the approved scope,
  acceptance criteria and decision records. Keep private planning notes private.
- Ask before spending money, creating accounts, adding credentials, changing
  repository settings or publishing a build. The owner handles secrets.
- Keep changes small and readable. Use Conventional Commits for each commit,
  pull request title and squash message. Never push directly to main.
- Obtain an independent review against the original requirement and complete
  diff. Fix or explain every finding. Report missing checks or reviews.
- Never disable a check, lower a budget, skip a test or grant your own exception.
  Only the owner may apply gates-approved after reviewing the exact revision.
  Never use the owner's connected account to apply this label.
- Routine agent-led squash merges of ordinary changes within an approved
  milestone are authorised. Before merging, verify the current revision,
  resolved conversations, independent review and all required checks. Require
  explicit success from quality-gate, frozen-gates, CodeQL (both analyses and
  the separate current alert verdict) and Dependency Review. Do not merge
  missing, stale, failed, skipped, neutral, cancelled or pending required
  results. Wait for any in-progress advisory review.
  Protected changes still need the owner's exact-revision approval.
- Milestone 0.1 installs separate identities and owner-only approval. The
  owner deferred an isolated GitHub App or trusted merge controller on
  23 December 2026. Routine merges may resume only after this protected
  closeout merges and main passes verification, within separately approved
  milestones and with every existing merge condition intact. Before routine
  merges resume, verify Codex and other AI integrations are separated from
  owner-user authorisations; remove remaining AI access to owner credentials.
  Use only verified non-owner credentials for automated repository writes.
  No gameplay or deployment is authorised by this closeout.
- Reconsider the dedicated GitHub App and unresolved check-source and
  commit-scoped status limitations at Milestone 1 closeout, and at each later
  closeout until resolved. Revisit earlier before accepting external
  contributions, public release or if a protection anomaly occurs. Record the
  owner's decision after presenting the recommendation, setup effort and costs;
  do not install an integration or spend without approval.
- At milestone end, independently demonstrate each gate rejecting a bad change
  and accepting a clean one. Report evidence and device limitations in plain
  language. Wait for approval before the next milestone.

## Foundations closeout

The owner accepted the Milestone 0 audit evidence on 23 December 2026.
Missing and outdated CodeQL results were observed, but their merge protection
could not be isolated from other blockers. This is a one-time acceptance of
that evidence gap, not a change to any required check or a precedent for
later audits. See `docs/adr/0004-foundation-audit-acceptance.md`. Routine
agent-led merging remains subject to the subsequent Milestone 0.1 closeout
conditions above. Never treat a partial local check as a complete CI run.
Report unavailable automatic Codex reviews; independent reviews still apply.

Run the standalone policy tests with `node --test scripts/*.test.mjs` on Node 24.
Check workflows with actionlint and zizmor. Keep the privileged policy job
independent of PR code, packages, caches and artifacts.

## Game boundaries

Use strict TypeScript, Vite, Three.js with WebGL 2, Web Audio and IndexedDB.
Keep fixed-step simulation and seeded randomness independent of rendering,
input, storage and wall-clock time. Protect save compatibility and test real
interruptions. Use Given/When/Then tests with one assertion per scenario.
Require at least 90% line and branch coverage separately and an 80% mutation
score on the simulation. Report real phone results separately from emulation.

## Trusted file checks

After installation the workflow scans open PRs against main every 15 minutes
and can be started manually on main. The owner or verified machine user may
also request an on-demand scan by editing the body of the open scan request
issue ([#27](https://github.com/CallumWilkinson/fishing-game/issues/27)).
Set its Request field to a unique UTC timestamp or request ID, preserving
the remaining text. The workflow reads metadata and immutable Git objects as
data only, never executes contribution code, and a request does not
grant owner approval. A new commit needs its own status. Wait for a completed
scan of that exact PR and revision.
Check the actual trusted workflow run, PR number, base, exact head and current
main before merging. Verify the expected source and actual run evidence for
every required check, not just the check name or a green badge. The deferred
controller is a known limitation, not proof of isolated check provenance.

Only PRs authored by the owner or the verified machine user
`callumwilkinson-ai` (numeric ID 372565589) from this repository are trusted
internal contributions. Missing or other origins require owner approval,
even for ordinary game source. Never copy external contributions into an
internal branch to avoid review. Apply the same full independent review and
all required checks regardless of origin.

Ordinary gameplay tests may be added or modified within approved milestones.
Put new Vitest suites in `tests/gameplay/<feature>.test.ts` and new Playwright
suites in `e2e/gameplay/<feature>.spec.ts`. Use lowercase names with letters,
digits and hyphens, and keep each file directly in its directory. Optional
shared gameplay helpers in those directories use `<feature>.helper.ts`.
The trusted guard requires owner approval for removing or renaming these files
and for changes to foundation suites, their fixtures, baselines, gate scripts,
configuration and other protected paths. The report check requires every
discovered gameplay suite to execute successfully, including all three browser
projects.

An existing regular root `index.html` is ordinary game source when modified,
not added, renamed, removed or changed to another file type. An existing
regular `assets.json` can be modified without owner approval only to append
new records or file paths to existing records, preserving all existing files,
order, origin, licence and attribution. Each addition must be a newly added
regular lowercase TypeScript source file under `src/`, marked project-original
with no third-party attribution. The trusted scanner verifies immutable base
and head Git objects; missing or invalid evidence cannot grant an exception.
Other protected paths remain protected, even in the same PR. Visual baselines,
binary assets, fixture changes, asset removals and existing attribution or
licence changes still require owner approval.

Independent review must confirm original authorship, intended interface
behaviour, unchanged coverage and no unapproved external scripts, permissions,
publication or scope changes. The scanner's structural checks do not establish
authorship or interpret HTML behaviour. Require all existing quality checks.

An independent reviewer must compare changed tests with the previous behaviour
and the approved requirements. Require explicit owner approval for removing
behavioural coverage or weakening an assertion, even when the modified file is
in an ordinary gameplay path. Renaming individual test cases or refactoring
assertions is permitted when coverage and strength are preserved. The
structural guard cannot judge whether an edited assertion is weaker; this
semantic decision relies on the reviewer and merging agent. Do not merge if
the difference is unclear until reviewed or approved. Keep tests with their
features and do not create new paths to bypass review.

For protected changes or external contributions, ask the owner to apply the
gates-approved label, comment `/approve-gates FULL_SHA` and submit a GitHub
approving review of that exact head. A comment alone is editable by write
collaborators and is not proof of owner approval. All three signals are required;
the latest label application must be by the owner, and the latest decisive
owner review must approve the current head. Agents never perform owner-only
actions or use the owner's credentials. Protected PRs must be machine-authored
so the owner can review them. The collaborator is intentionally not a code owner.
Removing the label or dismissing the owner review withdraws approval at the next
scan. A deleted comment also blocks the scan, but is not durable revocation on
its own. Recheck all evidence immediately before merging.
A stale status cannot authorise a merge.
Two open PRs against main with the same head share a status and are blocked.
Check for a replacement PR or revoked approval between scans, even when
GitHub still shows a passing status. Changes to the approved specification,
agent rules or quality controls require explicit owner approval.

## Code Review Rules

- Check the complete change against the milestone. Call out regressions in
  mobile controls, accessibility, rendering, offline updates and save integrity.
- Treat duplicate rewards, lost progress, invalid imports replacing a slot
  and real time advancing during interruptions as serious correctness issues.
- Flag tests that cannot fail, hidden opt-outs, changed references or limits,
  missing suites and unexpected changes to CI permissions. Check both sides
  of renamed files. Never approve changes to protected files for the owner.
- Give a concrete failure scenario, its impact and the affected location.
  Distinguish test fixtures from shipped behaviour and phone measurements.
