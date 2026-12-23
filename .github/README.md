<a id="github-專案設定"></a>

# GitHub Project Configuration

<a id="公開入口"></a>

## Public entry points

[Verification](workflows/verification.yml) runs local contract, architecture, documentation and regression checks. Check each result against the exact commit.

[Oracle verification](workflows/oracle-docs.yml) checks generated references through `pnpm check:oracles` and runs the full mutation campaign. Oracle changes on a pull request require approval of the current head.

Both workflows cancel superseded pushes and pull request runs separately. Manual and scheduled runs stay independent.

[Production Rich Menu](workflows/rich-menu.yml) validates rendering and simulated publication on relevant pushes. Only a manual publish request on `work` looks up the last successful release. It requires pending native changes, fresh acceptance, the production environment and a matching Web deployment before LINE writes.

Keep credentials out of logs and artifacts. See [GitHub responsibilities](../docs/development/workflow/github.md).
