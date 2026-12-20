# Page

- **MUST** Compose named screens through public Feature, Widget, Workflow and Layout entry points per the [Page guide](README.md). Pages own page-specific content composition, arrangement and display state, with URL parsing and navigation handled through native File Routes.
- **MUST NOT** Define source business forms, direct queries, Mutations, RPC, platform I/O or cache that belongs to a source Feature in Pages.
- **MUST** Verify deep links, reload, back navigation and resource switching on affected official pages.
