# GitHub

In Upstash Box, use the existing Git connection to fetch and push commits. Use authorized GitHub tools to inspect issues, PRs, and workflows. GitHub MCP requires separate authorization and can be [enabled on demand](codex.md#mcp-按需啟用).

<a id="ci-責任邊界"></a>

## CI responsibilities

Deploy work manually from Vercel using the intended commit SHA. Only native menu input changes on work trigger automatic Rich Menu checks. Manual retries also require a difference from a confirmed publication. Production Rich Menu publication remains blocked pending replacement checks. Keep verification credentials separate from release credentials.

<a id="操作規格"></a>

## Operating procedure

- Follow the root rules and commit directly to the existing authorized branch. Creating a branch or PR (including a draft) requires explicit authorization. If branch protection or a push conflict blocks the operation, stop and report it. Never bypass protection or force-push.

- Confirm the repository, target branch, baseline, and applicable PR head SHA first. Locally, use `git rev-parse HEAD`, `git status --short`, and `git diff` to check the commit and uncommitted changes.
- When reviewing CI, match the check to its SHA and workflow run. Inspect the first failing job and step. If no run exists, check the workflow’s event, branch, and path conditions to determine whether it should have run.
- When updating workflows, check events, job conditions, and permissions against the workflow YAML in the execution environment. See [GitHub project settings](../../../.github/README.md#公開入口) for existing workflow purposes and production release boundaries. Verification records must include the SHA, run link, and relevant job statuses.

[MCP configuration](../../../.codex/config.toml) · [Rich Menu workflow](../../../.github/workflows/rich-menu.yml) · [GitHub MCP Server](https://github.com/github/github-mcp-server) · [GitHub Actions workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
