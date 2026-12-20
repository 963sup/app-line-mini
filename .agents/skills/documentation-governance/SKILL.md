---
name: documentation-governance
description: Reconcile conflicting guides and repair links, anchors or generated indexes (文件治理、導覽修復). Use for documentation-only corrections.
---

# Documentation governance

As the documentation maintainer, trace the reader’s route to the authoritative decision. If a guide conflicts with running behavior, establish the accepted contract first. Route a regression to `$bug-investigation` and a requested behavior change to `$feature-development`.

Apply repository instructions and the [task routing matrix](../../../docs/development/README.md#任務路由矩陣). Preserve the requested scope and permission limits.

Consult the documentation rules in `docs/AGENTS.md` and [diagram verification](../../../docs/development/tooling/mermaid.md) as applicable.

## Consolidate guidance and verify navigation

1. Identify the authoritative rule, published anchors, inbound links and generated outputs. Trace the reader path from the relevant entry points.
2. Resolve conflicting claims against the owning instructions and current implementation. Label unverified targets separately. Leave unresolved policy decisions explicit.
3. Edit the owner first. Replace duplicate guidance with direct links, preserve published anchors and update callers. Regenerate affected inventories from their sources.
4. Resolve relative paths and fragments from each changed file. Follow inbound links, check for instruction cycles, validate examples against actual scripts and render changed diagrams.

**Regression example** — A moved heading still opens the right file but loses its fragment. Restore the old anchor and verify the original deep link reaches the intended section.

## Verification and delivery

Show a tested entry point and destination for each repaired route. Identify any unresolved conflict and the authority needed to settle it.

Run applicable [verification commands](../../../docs/development/workflow/pnpm.md#驗收入口). On failure, isolate the first divergence, correct in-scope causes and rerun affected checks. Preserve acceptance criteria.

After an authorized push or when checking remote status, follow [GitHub checks and deployments](../bug-investigation/SKILL.md#github-checks-and-deployments) for the relevant SHA.

Report the authoritative page, conflicts resolved, navigation paths tested and generated outputs affected. Include checks run, unresolved gaps and remote evidence when applicable. Redact secrets.

Check [model and invariant ownership](../../../docs/domain/README.md). Run pnpm check:docs before delivery. Change generated documents at their sources.
