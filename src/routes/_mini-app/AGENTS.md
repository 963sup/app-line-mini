# MINI App Routes

- **MUST** Maintain Directory Routes, named paths and Search validation per [page route guide](README.md); connect screens and navigation through public Page/Layout/Feature entry points.
- **MUST NOT** Write in Loader or BeforeLoad, or substitute URL, workspace selection or client state for source authorization.
- **MUST NOT** Maintain source business forms, Mutations, persistence or cross-context workflows in routes; never manually edit the generated route tree.
- **MUST** Verify official build, deep links, reload and applicable identity switching when changing resource location or navigation.
