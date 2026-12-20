<a id="codex-專案設定"></a>

# Codex project configuration

[Current architecture · Overall dependency graph](../docs/development/architecture.md#整體依賴圖)

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[config.toml configures shared features, MCP servers, and tool scope] --> B[Verify connections and authorization]
    C[Execution environment supplies personal credentials] --> B
    B --> D[Check service availability in the target environment]
    E[Change configuration] --> F[Check official references and schema]
```

[config.toml](config.toml) · [Official references and schema](../docs/development/tooling/openai-docs.md)

| Requirement                                                              | Entry point                                                                                                                                                                        |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository-wide invariants and local constraints                         | `../AGENTS.md` chain from root to working directory                                                                                                                                |
| Reusable practices loaded on demand                                      | [Skills](../docs/development/workflow/codex.md#外部文件技能與來源封裝); TanStack package knowledge loaded on demand via [Intent CLI](../docs/development/stack/tanstack.md#intent) |
| Allow, prompt, or deny command execution outside sandbox                 | Codex native [Rules](https://developers.openai.com/codex/rules/)                                                                                                                   |
| Consult external tools or data                                           | [Enable MCP on demand](../docs/development/workflow/codex.md#mcp-按需啟用) and confirm authorization                                                                               |
| Preserve business specifications, entry points, operations, and evidence | Use the model and invariants linked in [the domain index](../docs/domain/README.md)                                                                                                                                        |

The project has no persistent Intent hook. Package scripts and tests perform type, architecture, contract, and behavioral verification.
