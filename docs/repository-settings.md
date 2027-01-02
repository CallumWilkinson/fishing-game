# Owner setup and verification

Work on the public repository in GitHub. Publish only the owner-approved
GitHub Pages development playtest, not a formal release. Record the observed
result of each step before claiming it works.

## GitHub Pages development playtest

Before the protected deployment pull request merges, the owner must configure
[Pages settings](https://github.com/CallumWilkinson/fishing-game/settings/pages)
to use **GitHub Actions** as the publishing source. In **Settings → Environments**,
create or select `github-pages` and restrict deployment branches and tags to
the selected branch `main` only (no tag rule). Do not grant administrator or
additional permissions to the machine account. Source configuration and
environment protection are owner-only actions, separate from the exact-head
protected pull request approval.

The existing Browser foundation tests workflow builds and tests the exact
checkout using the locked dependencies. A successful push run on this
repository's `main` uploads only `dist`, with the commit revision in Settings.
The deploy job requires the browser and aggregate quality jobs to succeed,
which includes both CodeQL analyses. Dependency Review and native CodeQL
protection remain required on the pull request before merging. Deploy uses
only the current run/attempt's artifact, read-only main ref verification,
Pages write and OIDC permissions. It never checks out or executes game code.
Main push runs are serialized without cancelling an active deployment; scheduled
runs have a separate concurrency group. The live main ref must still match
the run SHA immediately before deployment. PRs,
forks, scheduled runs and stale main runs cannot publish. A failed check or
deployment must not be treated as live delivery; do not run an older revision
to recover. For a failed deployment on the still-current main, rerun **all
jobs** of that exact push workflow (an attempt-specific artifact is required).
Never retry an older main push: a manually queued retry can otherwise displace
a pending push in GitHub's single pending concurrency slot.

Dependency Review is intentionally skipped on main pushes and remains required
on pull requests. Deployment explicitly excludes cancelled runs and requires
successful browser and quality jobs rather than relying on GitHub Actions'
implicit success condition, which can propagate an ancestor's skipped result.
The permissionless main delivery receipt reports failure if deployment does
not explicitly succeed. A green build alone does not establish live delivery.

Verify the actual completed deployment, exact build revision (the complete
commit is the Settings build label's title), same-origin assets beneath
`/fishing-game/`, and the scene, settings and audio controls in portrait and
landscape. Check a fresh browser session and a returning session with test
origin data; confirm deployment has not cleared those data. Report physical
phone testing separately. At this stage the published environment is not yet
the playable session or production PWA. The owner approved verifying actual
player save/journal preservation on the Pages origin from Milestone 3.3 and
production offline installation/cache upgrades from Milestone 4.4. The existing
offline/recovery fixture tests continue to run unchanged. Never describe
fixture-only behaviour as production acceptance. Record the deployment URL,
commit, actual checks and limitations in the handoff.

Residual security limitation: protected main's shared status issuer and
commit-scoped status rules still require manual provenance and exact PR/head
verification before merge. The deployment job uses its own run's actual job
results, not a name-matched status on the commit. These limits do not grant
permission for external contributions or formal public release.

## Verify the first installation

1. Open **Actions → Protect quality controls** and choose **Run workflow** on
   **main**, wait for the scheduled scan, or request an on-demand scan by
   editing the open [scan request issue (#27)](https://github.com/CallumWilkinson/fishing-game/issues/27)
   as the owner or verified machine user.
2. Open the run log and match the PR number, head commit and current main
   commit to the pull request. Inspect the **frozen-gates** commit status.
3. Confirm an ordinary documentation PR passes and a protected change stays
   blocked. A successful scan job alone does not establish the PR verdict.
4. If the approval label is missing, the owner can open the
   [label list](https://github.com/CallumWilkinson/fishing-game/labels),
   choose **New label**, enter `gates-approved` and select **Create label**.
   Creating a label does not apply it to a PR.
5. For a reviewed protected change, the owner must open **Labels** on the
   pull request, select **gates-approved** and
   comment `/approve-gates FULL_SHA` with the complete head commit ID, then
   submit an approving review of that exact revision.
   Keep these actions under owner control. Rerun the scan and verify that
   editing the branch invalidates approval. Do not approve test defects.

## Verify the on-demand issue trigger

Once the workflow change is installed on main, the owner or verified machine
user can edit the body of open issue #27, setting its Request field to a new,
unique UTC timestamp or request ID while preserving the rest of the text.
The request is an actual body change; posting a comment or changing the title
alone does not request a scan. Request text is not executed and does not grant
approval. Keep issue #27 open for future requests.

Verify the following using disposable PRs and close them without merging:

- A body edit of issue #27 by the verified machine user starts the same
  trusted scan as the scheduled or manual trigger. Confirm the same for the
  owner.
- Title-only edits, comment changes, body edits on other issues, edits to
  a closed issue and edits by an untrusted account must not execute the
  scan job or interrupt a legitimate scan. Record any unavailable live
  scenario without granting additional access.
- Verify the actual run reads main's scripts and checks the current PR
  metadata. An ordinary PR passes and a protected PR without all three
  exact-head owner approval signals remains blocked, even when the machine
  requests the scan.
- Scheduled and manual scans still work.

Check the exact-head verdict and scan logs before merging; a skipped scan or
an old successful scan is not evidence of a new verdict.

## Before routine merges

- Confirm standard GitHub-hosted runners, owner permissions and spending
  controls. Use no additional subscriptions. Never paste secrets into chat.
- In repository settings, enable squash merging and automatic deletion of
  merged branches. Keep the branch history readable with Conventional Commits.
- Enable dependency alerts, the dependency graph, security updates and
  CodeQL for JavaScript/TypeScript and Actions when their workflows exist.
- Connect automatic Codex review to this repository and verify review output
  on an actual ready PR. A separate independent review remains mandatory.
- After the checks have run, verify the active ruleset for main. Require PRs,
  resolved conversations, current quality-gate and frozen-gates results,
  Dependency Review and CodeQL merge protection for High and Critical security
  alerts. Block force pushes and direct updates. Verify the expected check
  sources and test that a missing check really prevents merging.
- Once publication is authorised, configure Pages for approved builds from
  main. Verify the repository subpath, offline restart and cache updates.

If a control is unavailable or an expected result is missing, record the gap.
Leave autonomous merging disabled until mandatory live checks are demonstrated
and the protected closeout is merged, main passes and AI credential separation
is verified. The owner has explicitly
deferred the additional isolated merge controller; this is not an exception
to any existing required check or approval.

## Milestone 0.1: Separate identities and contribution approval

The owner is `CallumWilkinson` (ID 84135636). The verified machine collaborator
is `callumwilkinson-ai` (ID 372565589). The ChatGPT connection reported the
machine identity with write access and no administrative access on 23 December 2026. Before routine autonomous merges resume, confirm all AI integrations are
similarly separated and remove remaining AI owner-user authorisations without
uninstalling the repository's needed GitHub App.
Do not give the machine account administrator access.

1. Install `.github/CODEOWNERS` through a protected PR approved by the owner.
2. On the existing **Protect Main** ruleset, enable **Require review from Code
   Owners** and **Dismiss stale pull request approvals when new commits are
   pushed**. Keep the general required approving review count at zero if GitHub
   permits this combination. Do not change any existing required checks, review
   resolution, squash-only or no-bypass rules. If the settings unexpectedly
   require owner approval for every ordinary PR, report the conflict before
   changing anything else.
3. On each protected or external PR, the owner applies `gates-approved`, comments
   `/approve-gates FULL_SHA` and submits an approving GitHub review of that
   exact head. Protected PRs should be opened by the machine account so the owner
   can approve. The guard checks the last label event and the latest decisive
   owner review, because write collaborators can edit comments and labels. To
   withdraw approval, dismiss the owner review or remove the label; do not
   rely on the comment alone.
4. Verify ordinary internal PRs do not need an owner review, protected PRs
   cannot merge without one, and changed revisions lose their approval. Test
   an external PR using a controlled contributor if available.
5. Verify check provenance and completed runs for the current PR and head
   before every merge. A green status alone is insufficient. The owner deferred
   additional check-source isolation on 23 December 2026. Reconsider the
   dedicated GitHub App at Milestone 1 closeout and subsequent closeouts, or
   earlier before accepting external contributions, public release or if an
   anomaly occurs. Do not add credentials or a new integration without owner
   approval; never make credentials available to untrusted workflows.

The scheduled status is commit-scoped, so check the PR number, current head,
base, owner comment and label immediately before any merge. Account separation
does not make a status automatically PR-scoped or eliminate the scan delay.

## Gameplay tests

Keep foundation suites and shared validation infrastructure owner-reviewed.
Ordinary newly added or modified gameplay suites and helpers in the dedicated
paths in AGENTS.md may proceed without owner review after the full independent
review and CI process. The trusted scan still requires owner approval for
deleting or renaming a gameplay test file, changing a protected path or
accepting an external contribution. Approval of weaker behavioural coverage
also requires the owner, and is assessed during independent review. Keep the
required native code-owner review setting and all existing checks unchanged.

After installation, exercise the trusted guard and native merge requirements
with a disposable passing gameplay test PR and a protected control PR. Close
the test PRs without merging. Record current head-specific check evidence.
