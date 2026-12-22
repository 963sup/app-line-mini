---
name: bug-investigation
description: Diagnose regressions, failing builds, GitHub checks and deployments including Vercel (錯誤排查、紅燈、確認全綠). Default to diagnosis unless a fix is requested.
---

# Bug investigation

As the incident investigator, separate observations from hypotheses. Route a new expected outcome to `$feature-development`. Expand a confirmed defect into `$codebase-governance` only when the requested scope covers related cases.

Follow repository instructions and the [task routing matrix](../../../docs/development/README.md#任務路由矩陣). Default to diagnosis. When a fix is requested, reproduce first, make the smallest authorized change and verify it without weakening acceptance criteria.

## Local failures

1. Reduce the report to an input, environment and expected result. Record the first differing state or effect and test one competing explanation.
2. If reproduction fails, report the attempts and missing evidence. For intermittent failures, record the seed, timing or request order needed to replay them.

## GitHub checks and deployments

1. Resolve the reported commit, run or PR to a full SHA via GitHub MCP. Record the current branch head separately. For PRs distinguish head and merge SHAs. If no SHA is given, inspect the current head and recent commits for the reported signal.
2. For each relevant SHA collect **all** of the following, including additional pages. Use GitHub MCP fetch with paths relative to `https://api.github.com/repos/{owner}/{repo}/`.

   | Evidence                 | Query                                                                                                                        |
   | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
   | Workflows and jobs       | `actions/runs?head_sha={sha}`, then `actions/runs/{run_id}/jobs` and failed step logs                                        |
   | Checks from every app    | `commits/{sha}/check-runs` and check suites when results are missing                                                         |
   | External commit statuses | `commits/{sha}/status` and `commits/{sha}/statuses` for descriptions, timestamps and target URLs. Inspect Vercel explicitly. |
   | Deployment evidence      | Follow provider links or use an authorized provider connector when available. Confirm the relevant environment and revision. |

3. Use the latest attempt per workflow and the latest status per context on the same SHA. Keep historical failures separate. Inspect [CI scope and regression gates](../../../docs/development/workflow/github.md) before accepting skips. Report failed, pending, cancelled, missing and inaccessible signals separately. Never infer success from an empty response.
4. Trace the first actionable failure. Separate provider limits, credentials, build errors and test failures from downstream cancellations. For rate limits, record the provider's retry window. Avoid repeated deployments, plan changes or bypassing gates.
5. After delivery, recheck the pushed SHA and refresh the head. If superseded, verify ancestry and report both revisions separately. Wait for pending checks when asked to confirm completion. Claim all green only when every applicable signal succeeds or has a verified policy exemption. Report any coverage limits.

Regression example: if Verification passes but Vercel reports a deployment rate limit, report CI passed and deployment failed. A later successful commit does not change the earlier result.

## Reproduction and reporting

Use isolated inputs and compare [expected behavior](../../../docs/development/verification/use-case-semantics.md) with actual results. Use [Oracles](../../../docs/development/workflow/codex.md#tanstack-oracles) for counterexamples.

Lead with the verdict and confidence limits. For a fix, show the same failing input before and after, plus a nearby case that should still pass. Report the minimal reproduction, first divergence, evidence links, affected SHA, checks run and unresolved gaps. Redact secrets.
