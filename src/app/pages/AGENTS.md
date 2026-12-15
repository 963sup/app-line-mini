# Page

- **MUST** Compose named screens through public Feature, Widget, Workflow and Layout entry points per [Page guide](README.md); own page-specific URL parsing and navigation through native File Routes.
- **MUST NOT** Define source business forms, direct queries, Mutations, RPC, platform I/O or cache that belongs to a source Feature in Pages.
- **MUST** Verify deep links, reload, back navigation and resource switching on affected official pages.
- **MUST** Keep page-specific content composition, arrangement, navigation and display state in Pages.
