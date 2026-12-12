# Page

- **MUST** Compose named screens through public Feature, Widget, Workflow and Layout entry points per [Page guide](README.md); delegate URL parsing and navigation to Routes.
- **MUST NOT** Define source business forms, direct queries, Mutations, RPC, platform I/O or cache that belongs to a source Feature in Pages.
- **MUST** Verify deep links, reload, back navigation and resource switching on affected official pages. Playground reuses source operations rather than implementing business behavior separately.
- **MUST** Keep only page-specific content composition, arrangement and display state in Pages.
