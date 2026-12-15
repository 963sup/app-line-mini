# Browser verification

- **MUST** Operate through official pages; test actual link, reload and back navigation. Wait for observable readiness.
- **MAY** Use scopedTest to isolate LINE Actors, Firebase accounts and BrowserContexts for cases touching only owned resources and no global mutable state.
- **MAY** Intercept data for presentation-only cases.
- **MUST** Explicitly isolate manually created contexts; use real backends for persistence or authorization verification. [Configuration and execution](../../docs/development/playwright.md)
