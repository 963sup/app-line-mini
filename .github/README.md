<a id="github-專案設定"></a>

# GitHub Project Configuration

<a id="公開入口"></a>

## Public entry points

The automated regression workflow has been removed pending test redesign. A successful push provides no regression evidence.

[Production Rich Menu](workflows/rich-menu.yml) retains its production environment, deployment checks and SHA checks. Publication is blocked until replacement acceptance checks pass on the release SHA. Do not bypass the gate or publish manually to compensate.

Keep credentials out of logs and artifacts. See [GitHub responsibilities](../docs/development/workflow/github.md).
