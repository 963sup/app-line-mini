# Enabling MCP on demand

<a id="mcp-按需啟用"></a>

Codex CLI loads the [shared configuration](../../../.codex/config.toml) only for trusted projects. In user settings, trust only reviewed absolute repository paths. Run `codex mcp list` from the project root to check the effective configuration. Verify connectivity separately with a tool listing or authorized query.

The project enables only `openai-docs` by default. Use one `-c` per on-demand service. The change applies only to the current session.

```sh
codex -c 'mcp_servers.github.enabled=true' -c 'mcp_servers.context7.enabled=true'
```

If you need only one service, keep the corresponding argument. For other on-demand services, substitute `tanstack-source`, `firebase`, `shadcn`, `repomix`, or `graphify`. Graphify requires `uv` and a graph for the matching version. These switches affect MCP only and leave the CLI, Emulator, and CI unchanged.

<a id="外部文件技能與來源封裝"></a>

## External documentation, skills, and source packaging

- **Context7.** Check versions at the actual import site and in the lockfile. Choose parameters using the service’s current tools/list. Submit only public package names, versions, and API questions. Never send code, credentials, or user data. If no version matches, consult official tags, installed source, or CLI help, then check the local configuration and test it. Record the version, source, and capabilities still awaiting verification. [Official repository](https://github.com/upstash/context7)
- **Repomix.** Use only when the sources, contracts, tests, and configuration for one problem must be read together. Follow the [configuration](../../../.codex/config.toml) for MCP and CLI versions. Use `--include` and, where necessary, `--ignore`. Keep default exclusions and sensitive data scanning enabled. Check included paths, size, and scan results. Use `--stdout` for one-off runs. To retain output, first create a Git-ignored subdirectory under `.data/`. Exclude credentials, personal data, artifacts, and caches before sharing. Finally, verify against the current source, Git diff, and applicable tests. [CLI options](https://repomix.com/guide/command-line-options)
- **Skills.** Load external skills and required references on demand. Check versions, permissions, and the environment. Follow [Intent](../stack/tanstack.md#intent) for skills distributed with TanStack packages. Manage external skills through the [skill lockfile](../../../skills-lock.json) and the CLI pinned by pnpm. Before installation or updates, check the source, license, content, tool permissions, commit, path, and hash. If a pinned copy is missing, start with `pnpm exec skills install --frozen-lockfile --dry-run`. Remove dry-run only when restoration is necessary, then check `pnpm exec skills list` and confirm that Codex can load the skill. Routine development requires no such setup. [Official documentation](https://developers.openai.com/codex/skills)
