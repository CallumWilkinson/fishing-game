# Owner setup and verification

Work on the public repository in GitHub. Keep deployment disabled until the
owner approves publication. Record the observed result of each step before
claiming it works.

## Verify the first installation

1. Open **Actions → Protect quality controls** and choose **Run workflow** on
   **main**, or wait for the scheduled scan.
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
   comment `/approve-gates FULL_SHA` with the complete head commit ID.
   Keep these actions under owner control. Rerun the scan and verify that
   editing the branch invalidates approval. Do not approve test defects.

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
Leave autonomous merging disabled until the live checks are demonstrated.
