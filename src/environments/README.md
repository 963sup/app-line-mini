<a id="環境設定層"></a>

# Environment Configuration Layer

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Separate frontend and backend configuration; local environments, emulators, and production deployments must not be mixed.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Environment Configuration"]
    Root --> N1["client.browser.ts · Public Client configuration"]
    Root --> N2["line.ts · Named LINE entry"]
    Root --> N3["server.server.ts · Server keys and Provider"]
    Root --> N4["required-env.server.ts · Required server environment"]
```

Environments centrally interprets deployment environment values, public configuration, and required-value validation. Locate Browser, Shared, and Server configuration through the entry points below.

Configure according to public and privileged boundaries. Deployment values are injected by the environment; see the [Environment Template](../../.env.example) for named configuration and optional overrides. Test and CLI startup configuration is managed by their respective entry points.

<a id="職責矩陣"></a>

## Responsibility Matrix

| Component              | Ownership                                         | Not Responsible For                            |
| ---------------------- | ------------------------------------------------- | ---------------------------------------------- |
| client.browser.ts      | Vite public values, DEV, MODE                     | Private credentials, Admin SDK                 |
| line.ts                | Public Channel ID, LIFF ID, and entry resolution  | LINE identity verification, platform requests  |
| server.server.ts       | ServerKey, process.env reads, requiredProviderKey | SDK Clients, business operations               |
| required-env.server.ts | Required environment value checks                 | External connections or configuration services |

<a id="靜態依賴"></a>

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../docs/development/verification/ast.md). Trace user-visible configuration to [client.browser.ts](environment-client.browser.ts) and [line.ts](environment-line.config.ts). For server consumers, trace by purpose to [server.server.ts](environment-server.server.ts) or [required-env.server.ts](environment-required-env.server.ts).

<a id="內部構件分類"></a>

## Internal Component Classification

| Component                                     | Placement                                              |
| --------------------------------------------- | ------------------------------------------------------ |
| Public Vite configuration                     | Named allowed fields of client.browser.ts              |
| Public LINE entry points and pure parsing     | line.ts                                                |
| Server environment Key types and reads        | server.server.ts                                       |
| Required-value checks                         | required-env.server.ts or existing requiredProviderKey |
| Platform-specific Client / Credential Adapter | Infrastructure                                         |
| Specific business policy                      | Source Context                                         |

Retain existing interfaces; do not add duplicate configuration registries, generic service locators, or arbitrary environment dumps.

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

- New configuration or component → Deployment environment value or public entry configuration?; Deployment environment value or public entry configuration? (No) → Choose Context / Infrastructure / App by actual responsibility; Deployment environment value or public entry configuration? (Yes) → Allowed to expose to Browser?
- Allowed to expose to Browser? (Yes) → LINE public entry and Channel mapping?; LINE public entry and Channel mapping? (Yes) → line.ts; LINE public entry and Channel mapping? (No) → client.browser.ts.
- Allowed to expose to Browser? (No) → server.server.ts; server.server.ts → Required and needs missing-value checks?; Required and needs missing-value checks? (Yes) → Retain requiredEnv / requiredProviderKey.
- Required and needs missing-value checks? (No) → Retain serverEnv.

If public eligibility is uncertain, default to Server-only; first verify platform documentation and actual consumers. Do not convert server credentials into VITE_ values simply because the frontend needs a feature.

<a id="公開入口"></a>

## Public Entry Points

| File                                                         | Existing Exports                          | Purpose                                              |
| ------------------------------------------------------------ | ----------------------------------------- | ---------------------------------------------------- |
| [client.browser.ts](environment-client.browser.ts)           | clientEnv                                 | Named public configuration                           |
| [line.ts](environment-line.config.ts)                        | lineEntries, LineEntry, resolveLineEntry  | Public entry mapping and resolution                  |
| [server.server.ts](environment-server.server.ts)             | ServerKey, serverEnv, requiredProviderKey | Server environment values and required Provider Keys |
| [required-env.server.ts](environment-required-env.server.ts) | requiredEnv                               | Required configuration validation                    |

Use named entry points according to actual consumers; do not create a root barrel mixing Browser/Server. `serverEnv` retains original values and may return `undefined`. `requiredEnv` and `requiredProviderKey` trim whitespace and reject missing values. The former identifies the configuration name in errors, while the latter returns a generic service-not-configured error.

<a id="命名規範"></a>

## Naming Conventions

Retain deployment configuration names and named ServerKey; public Vite settings follow VITE_ rules. Use kebab-case filenames, maintain .server.ts and .browser.ts boundaries, and use camelCase for functions. New names should convey platform, purpose, and necessary scope, avoiding multiple Keys for the same semantics. Check deployment configuration, example files, and actual consumers together; do not rename arbitrarily.

<a id="設定狀態與執行環境管理"></a>

## Configuration State and Runtime Management

| Category                  | Source and Limitations                                              |
| ------------------------- | ------------------------------------------------------------------- |
| Public Vite configuration | Build/client environment; visible to users                          |
| Server-only configuration | Injected by deployment environment; server-only access              |
| Public LINE entry points  | Existing named mapping in line.ts; not trusted identity evidence    |
| Emulator / tests          | Configured by existing isolation environments and test entry points |

Configuration is not business state. Do not manage Sessions, users, transactions, or database Clients in Environments or introduce global mutable configuration caches. Avoid repeatedly parsing the same configuration at different entry points. Check build-time and runtime values against established platform semantics without assuming interchangeability.

<a id="line-公開設定與憑證隔離"></a>

## LINE Public Configuration and Credential Isolation

LINE Channel ID and LIFF ID are public entry identifiers; do not treat them as a verified audience or authorization basis. The server verifies credentials and allowed Channels according to existing LINE Authentication rules. Channel Secret, server-side Access Tokens, and Admin credentials must not enter VITE_, Browser Bundle, public responses, logs, or READMEs. Firebase Web public configuration, App Check Site Key, and Google Maps Browser Key are used according to existing public purposes; public Keys must still restrict use, origin, and quota where supported by the platform, and cannot serve as server-side authorization. See `../infrastructure/integrations/line/AGENTS.md` for related platform rules.

<a id="開發範例"></a>

## Development Examples

| Requirement                             | Placement                                                       |
| --------------------------------------- | --------------------------------------------------------------- |
| Add public Firebase Web configuration   | client.browser.ts; check allowed public fields                  |
| Add server-side Provider credential     | Named Key in server.server.ts; retain required-value validation |
| Adjust MINI App public LIFF entry point | line.ts; check Channel mapping and existing login flow          |
| LINE Token verification and SDK Client  | LINE Integration                                                |
| Test Emulator startup parameters        | Existing test or CLI entry point                                |
| Resource access policies                | Source Context / IAM                                            |

Document only configuration names, purposes, visibility, and consumers, never actual credential values.

<a id="驗收"></a>

## Verification

Check missing values, whitespace, and public fields for affected settings. For browser-reachable configuration changes, inspect Bundle and public output after a production Build. For deployment configuration changes, separately verify applicable environments and platform entry points.

[Isolation Acceptance](../../docs/development/integrations/firebase.md) uses the same demo project. Connections target local simulated services; production deployments are not shown in the diagram.

The local Vite application on an isolated host connects to Auth, Firestore, and Storage Emulators of the same demo-app-line-mini using synthetic identities and test values; it does not connect to production.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任與依賴"></a>

### Responsibilities and Dependencies

Browser configuration → Read Vite public values; LINE configuration → Resolve entries; Server → Read named Keys; Read named Keys → Required-value validation.

[Browser Configuration](environment-client.browser.ts) · [LINE Configuration](environment-line.config.ts) · [Server](environment-server.server.ts) · [Required-value Validation](environment-required-env.server.ts)

[Cross-layer Dependencies](../../docs/development/architecture.md) · [Design Trade-offs](#spec-設計決策)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="使用需求"></a>

### Usage Requirements

Deployment operators can configure public LINE entry points, browsers obtain only public values, and servers can identify missing required configuration. See [Layer Responsibilities](#architecture) for scope.

<a id="驗收案例"></a>

### Verification cases

Select applicable entry points using the [Acceptance Guide](../../docs/development/workflow/pnpm.md).

Configuration purpose (public LINE entry) → Browser reads public values and checks Channel and LIFF ID; Configuration purpose (required Provider Key) → Configured on server?; Configured on server? (Yes) → Server use only; Configured on server? (No) → Missing-value check fails, with diagnostics masking credential contents.

<a id="延伸驗證"></a>

### Extended Verification

Use synthetic server-side markers to inspect production browser artifacts and public outputs, confirming markers do not leak.

<a id="spec-設計決策"></a>

<a id="設計決策"></a>

### Design Decisions

VITE_ fields are browser-visible. Public Channel ID and LIFF ID locate entry points; LINE Integration handles identity verification.

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Firebase Client Auth, Firestore, and Storage handle login, data, and objects respectively; direct access remains restricted by their contracts and rules.

Firebase Client uses Auth, Firestore, and Storage separately; exposed capabilities and data paths follow source contracts and Security Rules.

<a id="施工順序"></a>

## Implementation sequence

<a id="變更時的建議順序"></a>

### Recommended Change Sequence

Inventory configuration names, deployment scope, and consumers against the environment template → Choose read entry points based on visibility and test missing values and whitespace with synthetic values; Choose read entry points based on visibility and test missing values and whitespace with synthetic values → Compare before-and-after results using acceptance cases; Compare before-and-after results using acceptance cases (uncovered conditions) → Record in checklist.

[Environment Template](../../.env.example) · [Acceptance Cases](#spec) · [Checklist](#todo)

<a id="todo"></a>

<a id="待核對"></a>

## Pending verification

<a id="後續變更時核對"></a>

### Checks for Subsequent Changes

- [ ] Use synthetic server-side markers to inspect production browser artifacts and public outputs, confirming markers do not leak.
- [ ] Use [Acceptance Cases](#spec) to record reproduction steps, actual results, and evidence locations for a required Provider Key that is not supplied.
