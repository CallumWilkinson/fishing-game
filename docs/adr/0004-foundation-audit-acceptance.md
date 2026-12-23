# 0004 | Accept foundation audit evidence and authorise routine merges

**Date:** 23 December 2026

**Status:** Accepted by the owner; effective after this decision merges and
the main checks pass.

## Context

The foundation audit and live trials demonstrated a High CodeQL alert with
green analysis jobs, blocked merge eligibility, missing results on new heads,
and successful recovery. Missing and outdated CodeQL merge protection could
not be isolated from other pending checks. This is an evidence gap, not a
demonstrated broken protection. See the [audit](../foundation-audit.md).

## Decision

The owner accepted the existing evidence as sufficient to close Milestone 0
rather than spend more time and AI credits attempting to isolate the remaining
CodeQL cases. Agents may perform routine squash merges of ordinary changes
within approved milestones after this decision is installed and verified.

All existing merge conditions remain mandatory: independent review, resolved
discussions, successful current quality-gate and frozen-gates, Dependency
Review, both CodeQL analyses and the separate current CodeQL alert verdict,
valid commit messages, current PR revision and owner approval for protected
changes. No agent may grant the label or exact-revision approval on the owner's
behalf. Missing, stale, skipped, neutral, cancelled, pending or failed required
results block merging. No ruleset, threshold, workflow or security control is
relaxed. This is agent-led verification and merging, not an unattended native
GitHub auto-merge setting.

## Consequences

The CodeQL evidence limitation remains documented and is not a blanket
exemption from future independent audits. Revisit it if evidence indicates a
protection is failing. Automatic Codex review remains advisory and unavailable
reviews must be reported and any in-progress advisory review must finish
before merging. Independent review remains mandatory. Publishing,
licensing and Milestone 1 implementation still require separate approval.
