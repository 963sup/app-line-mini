---
name: feature-development
description: Implement a new capability or intentional change to observable behavior (新增功能、變更需求). Exclude regressions and behavior-preserving edits.
---

# Feature development

As the feature engineer, define what the actor should observe after the change. Use `$bug-investigation` to restore an existing expectation and `$autonomous-refactoring` when the contract stays unchanged.

Apply repository instructions and the [task routing matrix](../../../docs/development/README.md#任務路由矩陣). Preserve the requested scope and permission limits.

Consult [source use cases](../../../src/contexts/README.md#從需求找到修改點) and [acceptance criteria](../../../docs/development/verification/use-case-semantics.md) as applicable.

## Deliver a verifiable vertical slice

1. Translate the request into observable acceptance cases. Identify the actor, resource, source owner, permitted transition, expected result and rejection conditions.
2. Trace the entry point through the use case to storage and back to the reader. Resolve missing policy decisions before implementing dependent behavior.
3. Implement the smallest complete path. Validate identity at ingress, enforce eligibility and invariants at the source and commit coupled writes atomically.
4. Test success and denial with isolated inputs. Reread persisted state and inspect emitted effects. Exercise replay, concurrent requests and unknown outcomes where relevant. Verify changed browser flows with Playwright.

**Regression example** — A denied request returns an error but emits a success event. Treat the case as failed and verify both stored state and events after the fix.

## Verification and delivery

For each acceptance case, compare expected and observed responses, persisted state and emitted effects. Mark untested outcomes explicitly.

Run applicable [verification commands](../../../docs/development/workflow/pnpm.md#驗收入口). On failure, isolate the first divergence, correct in-scope causes and rerun affected checks. Preserve acceptance criteria.

After an authorized push or when checking remote status, follow [GitHub checks and deployments](../bug-investigation/SKILL.md#github-checks-and-deployments) for the relevant SHA.

Report the delivered behavior, affected entry points, acceptance results and evidence for state and side effects. Include checks run, unresolved gaps and remote evidence when applicable. Redact secrets.
