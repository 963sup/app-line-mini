# LIFF and LINE MINI App

LINE Login LIFF and LINE MINI App both use the LIFF SDK. For the four project entries, see [LINE SPEC](spec.md#application-entries). Use [MINI App and LIFF launch specification](liff.md#mini-app-spec) for navigation and identity; use [LIFF Mock](liff.md#mock-workflow) for isolated browser verification.

<a id="mini-app-spec"></a>

## Application launch and navigation

Official references: [Adding LIFF apps](https://developers.line.biz/en/docs/liff/registering-liff-apps/), [Opening LIFF apps](https://developers.line.biz/en/docs/liff/opening-liff-app/), [MINI App Console](https://developers.line.biz/en/docs/line-mini-app/discover/console-guide/) and [Permanent links](https://developers.line.biz/en/docs/line-mini-app/develop/permanent-links/).

The project has one configured MINI App entry and three LINE Login LIFF entries. The MINI App internal Developing, Review and Published channels are a different concept, not the three window sizes. The Login LIFF sizes are Full, Tall and Compact. A Full-to-LIFF transition stays Full; a Tall or Compact origin closes before the destination opens. An external browser may open instead of a LIFF browser. Do not design these entries as a stack of modal windows.

Use official LIFF URLs for Login LIFF and MINI App permanent links for sharing MINI App pages. Preserve the destination relative to the configured endpoint and initialize before changing SDK callback parameters. The primary redirect uses the registered endpoint; additional destination information is carried through the LIFF redirect flow. SDK availability depends on scopes and client context. `liff.sendMessages()` is user-initiated, not official-account delivery; Flex or Template sent through it does not generate a message webhook.

Reuse [public entry configuration](../../../../src/environments/environment-line.config.ts), [initialization](../../../../src/infrastructure/integrations/line/mini-app/line-initialize.protocol.ts) and [URL builder](../../../../src/infrastructure/integrations/line/mini-app/line-url.protocol.ts). Follow [endpoint and identity verification](README.md#公開入口與動態路由). Actual Console settings and device behavior require independent verification.

<a id="mock-workflow"></a>

## LIFF Mock

Use the official `@line/liff-mock` package in a local browser to verify how the application integrates the LIFF SDK. Check the [lockfile](../../../../pnpm-lock.yaml) for the plugin and its `@line/liff` peer dependency.

<a id="操作規格"></a>

### Procedure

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

- Follow the [local development steps](README.md#本機開發) to start the services, then select an identity from the test login menu. The mock simulates browser SDK state, the local simulator handles server-side LINE HTTP requests, and the Firebase Emulator provides Auth and business data.
- Verify login, reload, account switching and sign-out with isolated accounts. Compare the active identity and visible data after each step. Record the [browser verification status](../../verification/playwright.md).
- The [Vite build](../../stack/vite.md#建置與驗收) checks that production output excludes the mock. [LINE device tests](README.md#真機開發) verify actual LIFF browser redirects and Channel configuration.

[Mock initialization](../../../../mocks/line/mini-app/line-init-mock.mock.ts) · [LIFF entry point](../../../../src/infrastructure/integrations/line/mini-app/line-initialize.protocol.ts) · Playwright configuration · Session tests · [LINE LIFF Mock documentation](https://developers.line.biz/en/docs/liff/liff-plugin/#liff-mock)
