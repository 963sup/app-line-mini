# LINE Rich Menu

Use workspaceMenuPages() in grid.ts as the only default. The three aliases and Daily default are stable. Single-page compilation supports saved drafts only.

Production `publish-native` rebuilds all Messaging API menus for the target Bot. Use a dedicated channel. This deletes menus created via API by other tools and all Aliases; old personal bindings do not transfer. Between clearing and reactivation there is no API default menu.

1. Compare versioned sources with all JSON and PNG artifacts, then validate each definition with LINE.
2. First delete menus with no Alias or default reference. Delete at most 100 per hour; on 429 or batch exhaustion wait 61 minutes, up to four waits.
3. Delete all Aliases, unset API default, then delete remaining menus. Reread all three as empty before uploading.
4. After all images upload, create Aliases, verify counts and mappings of menus and Aliases, set default, and recheck.

Failure midway may leave partial menus or no default. After resolving failure, rerun production publication from cleanup. Local verification does not clean the production channel.

[Native representation and hotspots](line-grid.protocol.ts) · [Artwork](line-artwork.protocol.ts) · [Image rendering](line-render.server.ts) · [Management](line-manage-menu.server.ts) · [Native publication](line-publish-native.server.ts)

Editing interactions reside in [Rich Menu Feature](../../../../../app/features/rich-menu/rich-menu-public.entry); publication commands are wired through [LINE scripts](../../../../../../scripts/line/) and [GitHub Workflow](../../../../../../.github/workflows/rich-menu.yml). See [AGENTS.md](AGENTS.md) for publication sequence and cleanup boundaries.

[Native acceptance](../../../../../../tests/rich-menu-native.test.ts) · [Publication tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/rich-menu-publish.test.ts) · [Rendering tests (archived)](https://github.com/963sup/app-line-mini/tree/368f21330423fd370741cde43e1a4a2e68f788e6/tests/rich-menu-render)
