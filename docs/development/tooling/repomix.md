# Repomix CLI

Use Repomix to package related source, contracts, tests, and configuration for review.
A package is evidence for inspection, not proof of business behavior or ownership.

## Environment

Follow the version in the [MCP configuration](../../../.codex/config.toml).
Use the pinned CLI through npm without adding a project dependency.

```sh
source /workspace/home/activate
cd /workspace/home/app-line-mini
npx --yes repomix@1.19.0 --version
npx --yes repomix@1.19.0 --help
```

Run subsequent commands in the selected task worktree.
The first invocation may populate the npm cache. Reuse it on later runs.

## Scope and output

- Start with the smallest Context, Subdomain, or module that answers the question.
- Include its contracts, consumers, tests, and configuration when needed.
- Keep default exclusions, Git ignore rules, and sensitive data scanning enabled.
- Exclude credentials, personal data, generated artifacts, and caches before sharing.
- Use metadata-only output for a repository-wide census before packaging contents.
- Use compression for discovery only; inspect full source before deciding behavior.

```sh
# Repository-wide source inventory
mkdir -p .data/repomix
npx --yes repomix@1.19.0 --include 'src/**' --no-files --token-count-tree \
  -o .data/repomix/inventory.xml

# Bounded Context package
npx --yes repomix@1.19.0 --include 'src/contexts/governance/**' --stdout

# Retained package for cross-checking
mkdir -p .data/repomix
npx --yes repomix@1.19.0 \
  --include 'src/contexts/governance/**,docs/domain/**,tests/oracles/**' \
  --style xml -o .data/repomix/governance.xml
```

Use `--ignore` for additional exclusions and `--token-budget` to enforce a task budget.
Inspect the selected paths, file and token counts, and security scan results.
Use `--stdout` for one-off packages; inspect scan results in a separate logged run
before sharing output because stdout mode suppresses logs.

## Architecture and refactoring

1. Record the source SHA, worktree diff, tool version, and selection patterns.
2. Use [Graphify](graphify.md) to identify candidate dependencies and affected callers.
3. Package the relevant sources with Repomix for comparison and review.
4. Confirm symbols, types, and references using [TypeScript Native](typescript-native-lsp.md).
5. Verify ownership, dependency rules, contracts, and applicable Oracle behavior.
6. Repeat the same selection after changes and compare file counts, token counts,
   and source diffs. Counts alone do not prove simplification or correctness.

Repomix Explorer or MCP may assist navigation of the selected package.
Use the actual worktree and applicable checks as the authority for conclusions.
Do not infer runtime behavior or missing dependencies from a compressed package.

## Retention and acceptance

Store retained packages in a Git-ignored task directory under `.data/`.
Do not commit packages or publish them without reviewing their contents.
Keep required evidence until verification is complete, then remove only task-owned output.

A usable package has a verified source revision, explicit scope, expected files,
reviewed security scan, and reproducible command. Report omissions and scan failures.
Follow [official CLI options](https://repomix.com/guide/command-line-options)
for additional flags and verify them against the installed version.
