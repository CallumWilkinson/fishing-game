# Foundations progress

**Milestone 0 is in progress.** The goal is to prove the engineering controls
on minimal fixtures before developing gameplay.

| Item | Evidence | Remaining work |
|---|---|---|
| Trusted policy | [Setup PR #1](https://github.com/CallumWilkinson/fishing-game/pull/1) merged with explicit owner approval. 15 local policy tests, actionlint and offline zizmor passed. | Verify live statuses, revocation and the ruleset on GitHub. |
| Independent review | The reviewer found an unprotected instruction path and a shared-head status collision. Both fixes passed re-review. | Repeat independent review for every PR. |
| Toolchain | Local Node 24, npm 11 and commitlint accepted the proposed commit and rejected invalid examples. | Check in a repeatable toolchain and exercise all suites in CI. |
| Game and deployment | No gameplay or deployment in the first setup PR. | Prove a minimal scene, saves, offline support, accessibility and performance budgets. |

## Next actions

1. Verify a normal documentation change and a protected change on separate PRs.
2. Establish the repository specification, browser fixtures and automated checks.
3. Agree measurable budgets, verify the owner settings and run an independent
   audit of every gate before advancing.

## Open risks

The shared owner identity and the interval between scans require a fresh
owner approval check at merge time. The maintainer must review this limitation
before autonomous merging is enabled. No licence or public deployment decision
has been made as part of the installation.
