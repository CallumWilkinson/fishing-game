# 0006. Allow routine gameplay tests

## Decision

On 23 December 2026 the owner authorised preparing a refinement to the
protected file policy so ordinary in-scope tests can accompany game features
without repeated owner approval. The policy PR must itself pass the existing
owner-only approval process and all required checks.

Allow additions and modifications of directly contained, lowercase named
`tests/gameplay/*.test.ts`, `e2e/gameplay/*.spec.ts` and `*.helper.ts` in
these directories. Retain default protection for everything else that was
previously protected, including foundation tests, shared test infrastructure,
visual references and gate configuration. The trusted metadata guard treats
file renames, removals and unknown change statuses in these paths as protected.
Native code-owner review stays enabled. The trusted guard is the additional
control for case and name variants, renames and deletions.

Automatically require the newly discovered gameplay suites to appear in
successful reports, preserving the original required suites and browser
projects. All quality thresholds, dependency checks, security scans, identity
requirements and independent reviews remain unchanged.

## Limitation

An ordinary content edit can weaken an assertion while retaining the filename.
A metadata-only guard cannot determine whether behaviour is still covered.
The independent reviewer and merging agent must inspect prior cases and
expected outcomes. Removing or weakening behavioural coverage requires owner
approval even when the file is otherwise ordinary. Do not claim that CI or
CODEOWNERS can prove semantic test strength. The deferred merge-controller
risks remain outstanding.

## Verification

Exercise status-aware allow and deny cases, foundation and external-origin
cases, and report checks for missing or unsuccessful new gameplay suites.
After approval and merge, verify ordinary gameplay tests pass the trusted
scan without owner review and protected changes still fail without approval.
Do not merge disposable test PRs. Record the live results before starting
the next approved milestone.
