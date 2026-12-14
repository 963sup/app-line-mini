# Page Routes

- **MUST** Keep page Route declarations in app/routes; mount Directory Routes using the configured virtual route tree. Preserve public URLs, existing Route IDs and parent layout lifecycles.
- **MUST** Limit Loader/BeforeLoad to reads or navigation decisions; allow preload replay. Never grant authority from Path, Search, SSR output or private cache.
- **MUST** Keep navigation and route-specific wiring here; Page/Layout/Feature consume explicit props and slots, not Route objects. Retain intent-based code splitting and bounded read-only preload.
- **MUST NOT** Import private application modules, bypass source authorization or implement source business policy. Server Routes and Server Functions remain under src/routes.
- **MUST** Verify generation, static dependencies, official build and relevant browser navigation behavior when changing routing boundaries.
