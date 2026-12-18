# Acceptance checklists

Check only applicable outcomes. Record evidence and disclose skipped checks.

## Definition of done

Compare results with the requested outcome. Review the diff for scope, confirm applicable checks finished and disclose gaps.

## Architecture

Confirm fact ownership, dependency direction, public contracts and transaction boundaries against the [architecture baseline](architecture.md).

## Type safety

Check affected references, narrowing and wire keys. Confirm the [configured type check](workflow/pnpm.md#驗收入口) passes.

## Security

Check identity, resource eligibility and denied operations. Confirm rejected requests leave no writes or success events.

## Regression

Verify the original case and affected consumers. Include applicable rejection, replay, concurrency and reread cases.

## Performance

Compare identical workloads, versions and environments. Report baseline, result, variance and correctness checks.

## Git delivery

For authorized pushes, confirm the remote contains the intended commit before cleanup. Follow the [delivery rules](workflow/codex.md#工作資源與收尾).

## Documentation

Resolve links and anchors, compare commands with package scripts and check affected indexes. Follow [diagram rules](tooling/mermaid.md) when diagrams change.
