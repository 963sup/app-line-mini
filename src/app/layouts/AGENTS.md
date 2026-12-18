# Layout

- **MUST** Manage shared shells, navigation placement, content slots, responsiveness and scope Providers per the [Layout guide](README.md). Global Layout centralizes global shells, headers, navigation, content spacing, responsive settings and Providers. Resource Layouts own their shared shells. Pages reuse these shells and slots. Connect data and interactions through source Features or public composition entries.
- **MUST NOT** Put business queries, Mutations, domain rules or page-specific content in Layouts, promote page-specific width, scrolling, arrangement or interaction state to shared Layouts, or bypass named entry points through private shells.
- **MUST** Verify identity and scope switching when changing shells or Providers.

- **MUST** Keep Session shells limited to shared navigation, identity and scope. Business-specific live collections, forms and renderers belong to their actual readers or interactions; required access monitoring starts promptly and cannot be disabled as a performance optimization.

- **MUST** Own shared parent Route declarations, navigation and scope lifecycle in their named Layout. Use native Outlet and preserve parent/child identity.
