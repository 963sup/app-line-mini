# Preparing a new session

<a id="新工作階段的環境準備"></a>

- **MUST** Use the Upstash Box identified in the [Codex workspace instructions](codex.md#development-strategy-and-tooling). Confirm the specified ID in the Box list and pass it directly as `box_id`. If the ID is unavailable, stop writing and report the problem. Do not switch environments independently.
- **MUST** Check the execution environment and pinned tool versions before running checks or verifying a commit. Reuse compatible dependencies and caches where possible. Install missing components in that Box without downgrading, skipping required checks, or using production data.

In each new shell, run `source /workspace/home/activate` first, then enter `/workspace/home/app-line-mini`. Verify the remote, worktree, branch, and SHA. Preserve uncommitted changes. If `work` is clean and can fast-forward, sync it with `git pull --ff-only origin work`. Follow project declarations and the lockfile for tool versions and dependencies. Read-only inspection and documentation-only edits require no dependency reinstall.

See [Codex workspace resources and cleanup](codex.md#工作資源與收尾) for worktree selection, isolation, pushing, and cleanup. If setup is complete and dependencies match, run the named commands directly. Use the initialization steps below only for a new checkout, mismatched dependencies, or missing environment capabilities.

Run the [setup script](../../../scripts/dev/setup.sh) at the root of an isolated checkout with Bash, Node, and npm available. It checks versions against package.json, installs tools in that worktree’s `.data/dev` as needed, installs dependencies from the lockfile, and prepares only the requested additional tools.

```bash
bash scripts/dev/setup.sh -- pnpm typecheck
bash scripts/dev/setup.sh --firebase -- pnpm check:env:firebase
```

Setup supports stable Node releases specified as `N.x` or `^N.M.P` (N ≥ 1). The latter requires the same major version and at least the specified release. Setup checks Node and pnpm before and after installation. Unrecognized declarations stop setup with an explanation.

Use `-- bash` to open a shell with the prepared tools. For browser work, follow the [local LINE procedure](../integrations/line/README.md#本機開發) and record the [browser coverage gap](../verification/playwright.md).

The `--firebase` option reuses Java 21. If missing on Linux, setup uses the official Adoptium package and SHA-256 checksum. On other platforms, follow the official installation procedure. The environment cache stays in the isolated worktree, is never shared across concurrent worktrees, and stores no Emulator business state. Setup neither selects tests nor runs full regression.

## Mandatory environment constraints

- **MUST** Develop in the designated Upstash Box and follow this guide, including Box identity and tool version checks.
- **MUST** Use isolated environments and synthetic test data and apply the mock and isolation constraints in `mocks/AGENTS.md`.
- **MUST** Rebuild isolated development data for development-time model changes; verify environment/database before reset and preserve published commitments and retention obligations.
