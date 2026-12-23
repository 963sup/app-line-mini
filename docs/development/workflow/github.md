# GitHub

In Upstash Box, use the existing Git connection to fetch and push commits. Use authorized GitHub tools to inspect issues, PRs, and workflows. GitHub MCP requires separate authorization and can be [enabled on demand](codex.md#mcp-按需啟用).

<a id="ci-責任邊界"></a>

## CI responsibilities

[Verification](../../../.github/workflows/verification.yml) runs the existing regression suite. The dedicated [Oracle job](../../../.github/workflows/oracle-docs.yml) owns scheduled mutations. Deploy work manually from Vercel using the intended commit SHA. Native menu inputs, acceptance tests and workflow changes trigger Rich Menu verification on work. Run `pnpm check:rich-menu` with the pinned dependencies to render into `dist/line-native-menu` and test the artifacts and publication sequence without LINE credentials. Pushes only verify. An authorized production release requires a manual workflow dispatch with publish enabled, pending native changes, successful acceptance on that SHA and a matching Web deployment. Keep verification credentials separate from release credentials.

<a id="操作規格"></a>

## Operating procedure

- Follow the root rules and commit directly to the existing authorized branch. Creating a branch or PR (including a draft) requires explicit authorization. If branch protection or a push conflict blocks the operation, stop and report it. Never bypass protection or force-push.

- Confirm the repository, target branch, baseline, and applicable PR head SHA first. Locally, use `git rev-parse HEAD`, `git status --short`, and `git diff` to check the commit and uncommitted changes.
- When reviewing CI, match the check to its SHA and workflow run. Inspect the first failing job and step. If no run exists, check the workflow’s event, branch, and path conditions to determine whether it should have run.
- When updating workflows, check events, job conditions, and permissions against the workflow YAML in the execution environment. See [GitHub project settings](../../../.github/README.md#公開入口) for existing workflow purposes and production release boundaries. Verification records must include the SHA, run link, and relevant job statuses.

[MCP configuration](../../../.codex/config.toml) · [Rich Menu workflow](../../../.github/workflows/rich-menu.yml) · [GitHub MCP Server](https://github.com/github/github-mcp-server) · [GitHub Actions workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)

## Oracle documentation

The Oracle workflow restores the independent Oracle ESLint importer and application from the single root PNPM workspace lockfile, verifies the lockfile against fresh release-age metadata, enforces the official presets, checks all derived references and runs an isolated full campaign for pull requests, work pushes, manual dispatch and nightly at 19:17 UTC (03:17 Taipei). It uploads summary.md and results.json from the current run for 14 days, or 30 days for scheduled campaigns. Use synthetic inputs only. No release jobs or production credentials. Scheduled execution requires the workflow on the default branch and Actions enabled.

### Oracle review

For a pull request changing Oracle tests, the checker, its command or workflow, the workspace configuration or the shared dependency lockfile, the review job compares the base with the proposed head. It requires an approval of that exact head from a human repository owner, member or collaborator other than the author. A later changes-requested or dismissed review invalidates that reviewer's approval. Re-run the job after review. This covers model and check edits as well as ID, prose and file removal. The document check runs independently.

Direct pushes to work run verification without the PR approval job. Require the review job and pull requests in branch rules to enforce approval before merge. This workflow grants no release authority.
