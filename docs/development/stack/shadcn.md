# shadcn

The shared UI uses Base Nova. [components.json](../../../components.json) defines the registry style, path aliases, and CSS variable settings. Check the lockfile separately for the `shadcn` CLI and the packages the components actually import, such as `@base-ui/react` or `@shadcn/react`. Downloaded registry source code stays in the project. Consumers rely on the public interfaces of local components.

<a id="使用端組裝要求"></a>

## Component composition requirements for consumers

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Need{"Do the local examples and registry offer a suitable component?"}
    Need -->|Yes| Use["Compose JSX and interactions with named imports"]
    Need -->|Add or replace| Check["Check the official Base Nova source and dependencies"]
    Check -->|Suitable| Use
    Need -->|Uncovered needs such as semantic containers| HTML["Use native HTML"]
    Use --> A11y["Verify names, focus, keyboard support, and responsive behavior"]
    HTML --> A11y
```

- **MUST** Check the local registry before adding or changing common interactions. Compose applicable official components using named imports, JSX, props, slots, events, and classes. When adding or replacing components, verify Base Nova, the source, and dependencies using shadcn MCP or the official CLI’s view or dry-run options.
- **MUST NOT** Merely imitate the appearance, add token imports, replace suitable components with equivalent custom interaction primitives, mix in Radix versions, or modify official registry source code. Keep business behavior in App and global tokens in app/styles.
- **MAY** Use native HTML for semantics, containers, and legitimate needs outside the registry’s coverage. Avoid forcing unrelated combinations to meet component usage targets.
- **MUST** Verify actual imports and JSX composition, affected accessible names, focus, keyboard support, and responsive behavior. Import counts alone are insufficient.

<a id="全庫版型基準fork"></a>

## Repository-wide layout baseline (Fork)

Use the current Repository Fork UI as the visual baseline. Apply its layout conventions to other feature pages without copying its business workflow.

- Use a transparent content wrapper, a clear heading hierarchy, and the existing Workspace Layout. Semantic `section` elements do not automatically get borders.
- Use `ui-panel` (12 px padding) or `ui-panel-spacious` (16 px padding) for functional areas. Use shadcn Card for composite cards. Avoid stacking borders on page wrappers, categories, and cards.
- `app/styles/globals.css` provides low-priority defaults for headings, form labels, and action feedback. Preserve content-specific requirements for specialized documents, charts, calendars, and data tables.
- Use named local Base Nova components such as Button, Input, Textarea, and NativeSelect for forms. Preserve native form behavior, accessible names, keyboard handling, and focus contracts. Avoid restyling existing control borders, radii, backgrounds, or padding at the call site. Adjust only the necessary layout, width, and official variant or size options.
- Use `resource-list` and `resource-list-row` for lists. Create sections only at well-defined functional boundaries and avoid introducing a parallel design system. Use one list container with row dividers for consecutive records. Reserve separate panels for independent forms, settings groups, and comments.
- For routine repository actions, follow the production Fork entry point’s Base Nova defaults of `variant="outline"` and `size="sm"`. Use `buttonVariants` for action links to retain link semantics. Pair recognizable Lucide icons with accessible text and preserve the selected state of stateful controls. Use default for primary submissions and destructive for destructive confirmations. Specialized content rows, charts, and editors need no fixed button size.

- Use the global responsive h1 style for standard page titles without repeating font sizes. Use Base Nova `outline` and `sm` for retry buttons after query failures. Preserve each source’s distinct behavior for retries, unconfirmed outcomes, and sign-in recovery.
- Use `resource-list-empty` or the existing Empty component for empty lists. Use status for loading and action results where appropriate and alert for errors. Avoid duplicate announcements when a Spinner appears alongside status text.

<a id="操作規格"></a>

## Operating procedures

- Start MCP with `pnpm exec shadcn mcp`. Queries and the CLI’s `view` command use the project registry and style.
- Before adding a component, run `pnpm exec shadcn add <component> --dry-run` to preview file and dependency changes. Confirm the scope, then add it using the same CLI. Keep existing components per shared UI rules. Compose state and business interactions through public interfaces at the call site.
- Check new paths, the package lockfile, and style sources. Verify keyboard navigation, focus, accessible names, responsive styles, and applicable states in the rendered UI.

`../../../src/interfaces/shadcn/AGENTS.md` · [Local component guide](../../../src/interfaces/shadcn/README.md) · [MCP configuration](../../../.codex/config.toml) · [shadcn CLI](https://ui.shadcn.com/docs/cli) · [shadcn MCP](https://ui.shadcn.com/docs/mcp) · [Lockfile](../../../pnpm-lock.yaml)
