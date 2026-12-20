# LIFF Mock

Use the official `@line/liff-mock` package in a local browser to verify how the application integrates the LIFF SDK. Check the [lockfile](../../../../../../pnpm-lock.yaml) for the plugin and its `@line/liff` peer dependency.

<a id="操作規格"></a>

## Procedure

<a id="diagram-01"></a>

```mermaid
sequenceDiagram
    participant Tab as Test tab
    participant Storage as sessionStorage
    participant Init as initMock
    participant SDK as LIFF SDK
    Tab->>Storage: Save the selected subject
    Tab->>Init: Reload the tab
    Init->>SDK: Register LiffMockPlugin and initialize mock mode
    Init->>Storage: Read the scope and subject
    alt Matching test identity found
        Init->>SDK: Set the test identity with $mock.set after login
    else No identity selected or found
        Init->>SDK: Set isLoggedIn to false
    end
```

- Follow the [local development steps](../../README.md#本機開發) to start the services, then select an identity from the test login menu. The mock simulates browser SDK state, the local simulator handles server-side LINE HTTP requests, and the Firebase Emulator provides Auth and business data.
- Verify login, reload, account switching and sign-out with isolated accounts. Compare the active identity and visible data after each step. Record the [browser verification status](../../../../verification/playwright.md).
- The [Vite build](../../../../stack/vite.md#建置與驗收) checks that production output excludes the mock. [LINE device tests](../../README.md#真機開發) verify actual LIFF browser redirects and Channel configuration.

[Mock initialization](../../../../../../mocks/line/mini-app/line-init-mock.mock.ts) · [LIFF entry point](../../../../../../src/infrastructure/integrations/line/mini-app/line-initialize.protocol.ts) · [Playwright configuration (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/playwright.config.ts) · [Session tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/session.spec.ts) · [LINE LIFF Mock documentation](https://developers.line.biz/en/docs/liff/liff-plugin/#liff-mock)
