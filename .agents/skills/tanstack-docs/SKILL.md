---
name: tanstack-docs
description: Find version-matched official TanStack API guidance, package skills, release and migration evidence for framework tasks.
---

# tanstack-docs

Read `docs/development/stack/tanstack.md` and `docs/development/workflow/codex.md` (Routing TanStack tasks). Identify the actual importer, installed version and public exports from package.json and lockfile. Follow the official Intent-managed Skill Loading block in `AGENTS.md`. Preserve the existing `intent.skills` allowlist; do not enable additional sources without authorization. Use `pnpm exec intent list --json` and `pnpm exec intent load <package>#<skill>` for the smallest applicable package skill. Use `pnpm exec tanstack search-docs <query> --library <library> --json` for discovery; inspect official page, version and installed declarations before relying on an API. Cover Start, Router, Query, DB, Form, Table, Store and other relevant TanStack packages without assuming installation. Distinguish latest docs, release tags, preview and installed behavior. If skill metadata lags, report the mismatch and verify the actual API. Use official release notes and source at the matching tag when needed. Do not copy documentation or treat search hits as compatibility proof. Route Oracles work to the five existing official skills, not this lookup skill.
