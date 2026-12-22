# Widget

- **MUST** Compose cross-context displays, slots and event wiring through source Features, public Workflows or applicable Widgets per [Widget guide](README.md); a named `*.entry.ts` exposes only its own capability.
- **MUST NOT** Call RPC, platform I/O or Mutations directly, or own cross-context mutation steps, business policies or data.
- **MUST** Verify composition through source outcomes, authorization failures and scope changes.
