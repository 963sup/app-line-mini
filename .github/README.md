<a id="github-專案設定"></a>

# GitHub Project Configuration

<a id="公開入口"></a>

## Public entry points

[Verification](workflows/verification.yml) covers build-time checks and isolated regression. Check each result for the exact commit.

[Production Rich Menu](workflows/rich-menu.yml) retains its production environment, deployment checks and SHA checks. Pushes verify rendered artifacts and simulated publication. Only an explicit publish dispatch with pending native changes can proceed after acceptance passes on the release SHA.

Keep credentials out of logs and artifacts. See [GitHub responsibilities](../docs/development/workflow/github.md).

[Oracle verification](workflows/oracle-docs.yml) checks generated specifications and runs isolated campaigns. Pull requests that change Oracle tests or their verification require fresh approval.
