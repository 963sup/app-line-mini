# Layout

- **MUST** Manage shared shells, navigation placement, content slots, responsiveness and scope Providers per [Layout guide](README.md); connect data and interactions through source Features or public composition entry points.
- **MUST NOT** Put page-specific content, business queries, Mutations or domain rules in Layout, or bypass named entry points through private shells.
- **MUST** Verify Outlet, desktop/mobile navigation, focus and identity/scope switching when changing shells or Providers.
- **MUST NOT** Promote page-specific width, scrolling, arrangement or interaction state to shared Layout.
- **MUST** Centralize global shells, headers, navigation, content spacing, responsive configuration and Providers in global Layout; use corresponding Layouts for resource-scoped shared shells. Pages reuse existing shells and slots.

- **MUST** Keep Session shells limited to shared navigation, identity and scope. Business-specific live collections, forms and renderers belong to their actual readers or interactions; required access monitoring starts promptly and cannot be disabled as a performance optimization.

- **MUST** Own shared parent Route declarations, navigation and scope lifecycle in their named Layout. Use native Outlet and preserve parent/child identity.
