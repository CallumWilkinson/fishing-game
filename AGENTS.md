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
- At milestone end, independently demonstrate each gate rejecting a bad change
  and accepting a clean one. Report evidence and device limitations in plain
  language. Wait for approval before the next milestone.

## Foundations closeout

The owner accepted the Milestone 0 audit evidence on 23 December 2026.
Missing and outdated CodeQL results were observed, but their merge protection
could not be isolated from other blockers. This is a one-time acceptance of
that evidence gap, not a change to any required check or a precedent for
later audits. See `docs/adr/0004-foundation-audit-acceptance.md`. Routine
agent-led merging may begin once this decision is installed on main and its
checks pass. Never treat a partial local check as a complete CI run.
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
and can be started manually on main. It reads metadata only. A new commit
needs its own status. Wait for a completed scan of that exact PR and revision.
Check the actual workflow run and current main before merging.

For protected changes, ask the owner to apply the gates-approved label and
comment `/approve-gates FULL_SHA` on that PR using its full head commit ID.
Agents must never perform either action, including via the connected owner
account. A shared identity makes this a procedural boundary. Removing the
label or deleting the comment withdraws approval at the next scan. Recheck
both immediately before merging. A stale status cannot authorise a merge.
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
