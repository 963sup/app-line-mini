# Prompt library

Copy one prompt and replace the angle-bracket fields. When referenced from a playbook, use the caller’s scope, goal and constraints.

## Autonomous execution

```text
Complete <goal> within <scope>. Apply the relevant repository instructions, verify the result and report evidence and remaining blockers. Continue independent work if a step is blocked.
```

## Refactoring

```text
Refactor <scope> to remove <problem>. Preserve <contracts>. Verify affected callers and observable behavior before and after.
```

## Review only

```text
Review <scope> for <risk>. Leave files unchanged. Rank findings by impact and include locations, evidence and coverage gaps.
```

## Investigation

```text
Reproduce <symptom> in <scope>. Trace the first divergence and report a minimal case and supporting evidence. Leave production code unchanged.
```

## Verification

```text
Verify <claim> against <revision>. Report the checks, results and untested paths.
```

## Minimal change

```text
Implement <outcome> in <scope> with the smallest change that preserves <constraints>. Exclude unrelated cleanup.
```
