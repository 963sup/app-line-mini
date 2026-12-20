<a id="openai-官方文件-mcp"></a>

# Official OpenAI documentation MCP

When developing or reviewing OpenAI integrations, consult the official documentation directly or search it through the project’s `openai-docs` MCP server. Check the service’s current `tools/list` for available documentation tools. Queries to the documentation endpoint require no application API key.

<a id="操作規格"></a>

## Operating procedure

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Need{"What needs verification?"}
    Need -->|Capabilities and examples| Search["search_openai_docs"]
    Search --> Fetch["fetch_openai_doc"]
    Need -->|HTTP method and path| List["list_api_endpoints"]
    List --> Spec["get_openapi_spec"]
    Fetch --> Compare["Compare server requests and response parsing"]
    Spec --> Compare
    Compare --> Test["Verify with isolated inputs"]
```

Use `query` to describe a capability, such as image input in the Responses API. Pass the corresponding document’s `url` when fetching documentation or OpenAPI specifications.

Base documentation updates and implementation reviews on the server’s `POST /v1/responses` call and the selected `OPENAI_VISION_MODEL`. Confirm that the model supports the use case’s image or PDF inputs, the requested output format, and the response fields the server reads. Verify requests and parsing with isolated inputs. Use results from the target environment to confirm actual model capabilities and service permissions. See the [caller](../../../src/infrastructure/integrations/openai/files/openai-responses.request.server.ts).

The server environment supplies `OPENAI_API_KEY` when the application calls the OpenAI API. Documentation queries and application calls use separate service endpoints.

[MCP configuration](../../../.codex/config.toml) · [OpenAI documentation MCP](https://developers.openai.com/resources/docs-mcp) · [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)

<a id="codex-設定與-cloud"></a>

## Codex configuration and Cloud

When changing project settings, consult the official configuration reference, then check each key’s nesting, type, scope, and default against the official schema. Parsing the configuration with the local CLI verifies syntax. Observe the relevant Cloud task to confirm runtime behavior. [Configuration reference](https://developers.openai.com/codex/config-reference/) · [Configuration schema](https://developers.openai.com/codex/config-schema.json)

Use the new environment guide for Cloud tasks launched from desktop, web, or mobile. For Code Review, Linear, or GitHub integrations using Legacy environments, consult the Legacy guide. Before troubleshooting networking, caching, or credentials, identify the task’s environment. [Cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments) · [Cloud Legacy](https://developers.openai.com/codex/cloud/environments/)

<a id="codex-的目錄指引"></a>

## Codex directory instructions

- **Check which rules apply.** At each level from the project root to the launch directory, select the first existing file in this order — `AGENTS.override.md`, `AGENTS.md`, then any configured fallback. Even an empty override masks rules at the same level. Deeper directories take precedence. When editing subdirectories from the root, also read local instructions along the target path. Follow explicit links to locate cross-directory contracts. [Official guide](https://developers.openai.com/codex/guides/agents-md/) · [Loading implementation](https://github.com/openai/codex/blob/3ce49efb2151da65cd03d45b6ba46441b7edcfcd/codex-rs/core/src/agents_md.rs)
- **Check capacity.** This repository keeps the default `project_doc_max_bytes` of 32 KiB and adds no fallback filenames. Instruction chain verification counts raw UTF-8 bytes and allows two additional LF characters between levels. Check user-level and runtime configuration separately.
- **Design tasks.** Specify the goal, scope, and completion criteria. See the [skills guide](../workflow/codex.md#外部文件技能與來源封裝) for task-specific workflows, [Rules](https://developers.openai.com/codex/rules/) for command permissions, and the [project configuration](../../../.codex/README.md) for MCP responsibilities. [GPT-6 Astra developer guide](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra) · [Recommendations for designing instructions and skills](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)
