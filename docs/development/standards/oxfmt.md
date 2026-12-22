# Oxfmt

- **MUST** Format and check code/style changes before commit using the same PR diff baseline.
- **MUST NOT** Change business intent or overwrite other tasks through formatting.

The [root configuration](../../../oxfmt.config.ts) follows TanStack’s formatting rules, sets the line width to 100 characters, and preserves import order. The CLI and the Operation scaffolding tool share this configuration. Formatting excludes generated route files, shadcn components, hooks, lib, and the lockfile.

Oxfmt owns layout. Its 100-column width is a target. Preserve complete links, table rows and paragraphs.
Generate the domain, API and diagram indexes with the same formatter used by `pnpm check:docs`.
Edit Oracle reference text in the source test header, then run `pnpm docs:oracles`.

Markdownlint checks heading order and sibling uniqueness. Named skill front matter can supply the title.
Anchors may precede headings. Only `a`, `details` and `summary` are allowed as HTML elements.
Use inline code for placeholders such as `<module>`.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Change{"Which files need checking?"}
    Change -->|Pre-commit code and style changes| Base["Set VERIFY_FORMAT_BASE"]
    Base --> Write["pnpm format:write"]
    Write --> Check["Run pnpm format:check against the same baseline"]
    Change -->|Single file or Markdown| File["pnpm exec oxfmt --check path/to/file"]
    File -->|Changes needed| Review["Run --write only on the selected files and review the diff"]
    Review --> File
```

The [file selection script](../../../scripts/check/format.sh) selects only code and style files that have changed relative to `VERIFY_FORMAT_BASE` (default `HEAD`), including new files that Git does not ignore. CI checks the diff against the PR base or the commit preceding the push.

See [Oxlint](oxlint.md) for static analysis rules.
