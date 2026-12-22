---
name: operation-design
description: 'Design or revise app-line-mini commands, queries and operation contracts exposed through server functions or HTTP.'
---

# operation-design

1. Read AGENTS.md and docs/development/operations.md. Trace a sibling operation from entry point to use case and persistence. Identify the caller, owner, authorization, inputs, output and public failures.
2. For a new operation inspect scripts/operation/operation-scaffold.tool.ts for supported arguments before using pnpm scaffold:operation. Review generated changes. Preserve existing callers when evolving a contract.
3. Keep channel translation in adapters. Check eligibility and current state in the owning use case. Group jointly required decisions and writes atomically. Define duplicate request and uncertain outcome behavior before adding retries.
4. Test success and reread, denial without writes, invalid inputs and replay. For competing writes verify the invariant. Run pnpm check:contracts and pnpm check:api-docs. Report affected consumers, compatibility and check results.
