# 0002. Evaluate changes to controls from the default branch

## Decision

Check proposed changes with the rulebook and scripts already on main. The
trusted workflow inspects pull request metadata and reports a status against
the head commit. It has no reason to execute proposed files or consume their
build output. Use read-only jobs to exercise the candidate code separately.

## Why

A change that edits a test threshold could also edit the workflow evaluating
it. The separate default-branch policy protects both paths. A scheduled scan
avoids executing privileged work in response to untrusted pull request events.
This adds latency. A maintainer can also start the scan manually from main.

## Limits

A status belongs to a commit. Two open PRs sharing a head must receive a
single failing verdict. A removed approval can take time to reach GitHub's
displayed status. Check the current revision, active approvals and actual
trusted workflow run immediately before any merge. A shared GitHub identity
cannot establish which human or tool made a change.

## Verification

Exercise ordinary and protected changes independently. Confirm new commits
cannot inherit old approvals. Require actual merge protection in addition
to local policy tests. No autonomous merge is permitted during installation.
