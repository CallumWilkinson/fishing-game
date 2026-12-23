# ADR 0005: Separate owner and automation identities

Status: approved scope; installation and live audit pending.

Milestone 0.1 strengthens the completed foundations without changing gameplay
scope, spending limits, quality thresholds or required checks. GitHub now
reports the separate `callumwilkinson-ai` collaborator (ID 372565589) as the
connected ChatGPT identity with push access but not administration. The owner
remains `CallumWilkinson` (ID 84135636). Codex and any remaining credentials must
also be verified before routine autonomous merging resumes.

Use native CODEOWNERS review for protected paths and dismiss stale reviews.
Default to owner review with narrow unowned exceptions for ordinary source and
prose; retain the frozen path guard for case variants, renames and new paths.
The native rule must be enabled by the owner after CODEOWNERS lands on main.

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
Pause routine autonomous merging until that audit is complete. Do not weaken
the existing rules while installing additional protections.
