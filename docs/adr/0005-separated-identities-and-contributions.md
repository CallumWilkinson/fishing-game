# ADR 0005: Separate owner and automation identities

Status: approval controls installed and audited; additional merge-controller
hardening deferred by the owner on 23 December 2026. Routine merges resume
only after the protected closeout is merged and main passes verification.

Milestone 0.1 strengthens the completed foundations without changing gameplay
scope, spending limits, quality thresholds or required checks. GitHub now
reports the separate `callumwilkinson-ai` collaborator (ID 372565589) as the
connected ChatGPT identity with push access but not administration. The owner
remains `CallumWilkinson` (ID 84135636). Codex and any remaining owner-user
authorisations must be verified and any remaining AI access to owner
credentials removed before routine autonomous merging resumes. Use only
verified non-owner identities for automation; do not use an unverified
integration to write or approve.

Use native CODEOWNERS review for protected paths and dismiss stale reviews.
Default to owner review with narrow unowned exceptions for ordinary source and
prose; retain the frozen path guard for case variants, renames and new paths.
The owner enabled native code-owner review and stale review dismissal after
CODEOWNERS landed on main, retaining zero general required reviews.

Extend the trusted metadata policy: a PR must originate in this repository and
be authored by one of the two verified user IDs to be treated as internal.
Other or missing origins require the owner's label application, exact-head
approval comment and latest decisive approving GitHub review of that head.
Comments can be edited by write collaborators; a current formal review anchors
approval to the actual owner, and label event history prevents a machine from
restoring a revoked label. Compare immutable base/head revisions and fail closed
at GitHub's comparison limit rather than trust a mutable PR file listing.
External code must not be copied to an internal branch to
circumvent this rule. All independent review and CI requirements still apply.

The current GitHub Actions status source does not identify an individual
workflow. The scheduled scan also reports commit-scoped results, not a unique
PR permission. An isolated status issuer and any stronger merge restriction
require owner approval and a separate design and live audit before claiming
that automation cannot falsify a result or merge an unapproved external PR.
The owner chose to defer an isolated merge controller and continue development
under the existing checks. Verify the expected workflow and exact PR evidence
immediately before merging. No existing check or approval is waived.

The live audit used [ordinary PR #11](https://github.com/CallumWilkinson/fishing-game/pull/11)
and [protected PR #12](https://github.com/CallumWilkinson/fishing-game/pull/12).
The ordinary change became eligible without owner review; the protected change
was blocked without approval, became eligible with exact-head owner approval
and was blocked again after a new commit dismissed that review. Both test PRs
were closed without merging. External-origin policy has targeted test coverage,
but a controlled external contributor has not been tested live.

Reconsider the dedicated GitHub App at the end of Milestone 1 and every later
milestone closeout until resolved. Revisit earlier before accepting external
contributions, public release or if an anomaly occurs. Do not add credentials,
services or spending without owner approval.
