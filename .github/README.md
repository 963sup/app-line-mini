<a id="github-專案設定"></a>

# GitHub Project Configuration

<a id="公開入口"></a>

## Public entry points

[Verification](workflows/verification.yml) covers build-time checks and isolated regression. Check each result for the exact commit.

[Production Rich Menu](workflows/rich-menu.yml) retains its production environment, deployment checks and SHA checks. Publication is blocked until replacement acceptance checks pass on the release SHA. Do not bypass the gate or publish manually to compensate.

Keep credentials out of logs and artifacts. See [GitHub responsibilities](../docs/development/workflow/github.md).

[Oracle verification](workflows/oracle-docs.yml) checks generated specifications and runs isolated campaigns. Pull requests that change Oracle tests or their verification require fresh approval.
