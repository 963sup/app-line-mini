# End-to-end verification

- **MUST** Verify key cross-system journeys and observable results through official entry points; use real isolated backends for persistence or authorization.
- **MUST** Test actual navigation, reload, back and post-rejection state; do not replace the operation under test with mocks or direct writes.
- **MUST** Explicitly isolate manually created BrowserContexts. [Configuration and execution](../../docs/development/playwright.md)
