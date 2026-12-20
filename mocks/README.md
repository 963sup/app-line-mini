<a id="模擬環境與測試資料"></a>

# Simulated Environments and Test Data

Create reproducible local data, LINE HTTP simulator, and LIFF Mock; acceptance still uses production entry points and isolated environments.

Inherits `../AGENTS.md` and `AGENTS.md`. Current architecture follows [architecture.md](../docs/development/architecture.md).

<a id="職責矩陣"></a>

## Responsibility Matrix

| Component | Ownership                                         | Not Responsible For                     |
| --------- | ------------------------------------------------- | --------------------------------------- |
| config/   | Simulation modes and test values                  | Production configuration                |
| firebase/ | Local Emulator guards and seeds                   | Production data resets or migrations    |
| fixtures/ | Synthetic events, data, and protocol samples      | Real personal data or valid credentials |
| line/     | LINE Messaging, MINI App Mock, and HTTP simulator | Business authorization policies         |

<a id="靜態依賴"></a>

## Static Dependencies

<a id="diagram-01"></a>

```mermaid
flowchart TD
  subgraph OWN["mocks/"]
    C["config/"]
    F["firebase/"]
    X["fixtures/"]
    L["line/ · messaging / mini-app / simulator"]
  end
  subgraph DEP["Sources and Consumers"]
    T["Verification cases"]
    P["package.json / scripts/"]
    E["Firebase Emulator"]
    API["Public Platform Protocols / LIFF Mock"]
  end
  T --> X
  T --> F
  P -->|Local wiring| F
  P -->|Simulation startup| L
  F --> E
  F --> X
  L --> C
  L --> X
  L -->|Protocol basis| API
```

The diagram summarizes data and simulation wiring; platform protocols are not production service connections. Production Bundles must not contain unintended test doubles.

<a id="依賴白名單"></a>

## Dependency Allowlist

| Source             | Allowed Dependencies                                     | Prohibitions or Restrictions                                   |
| ------------------ | -------------------------------------------------------- | -------------------------------------------------------------- |
| config/, fixtures/ | Synthetic data and required public contracts             | No real personal data, valid tokens, or production credentials |
| firebase/          | Local Emulator and source data contracts                 | Check Auth, Firestore, and Storage before writing              |
| line/              | Official Mock, public platform protocols, and local HTTP | No fallback to production platforms                            |

<a id="內部構件分類"></a>

## Internal Component Classification

| Component                 | Placement Rule                   |
| ------------------------- | -------------------------------- |
| fixture                   | fixtures/                        |
| seed / environment guards | firebase/                        |
| LINE HTTP simulator       | line/simulator/                  |
| LIFF Mock                 | line/mini-app/                   |
| Simulation wiring         | line/start-simulator.ts, config/ |

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

<a id="diagram-02"></a>

```mermaid
flowchart TD
  START["New component"] --> Q0
  Q0{"Synthetic test data or event?"} -->|Yes| A0["fixtures/"]
  Q0 -->|No| Q1
  Q1{"Firebase seed or local check?"} -->|Yes| A1["firebase/"]
  Q1 -->|No| Q2
  Q2{"LINE HTTP simulation?"} -->|Yes| A2["line/simulator/"]
  Q2 -->|No| Q3
  Q3{"LIFF / Messaging Mock?"} -->|Yes| A3["line/mini-app/ or line/messaging/"]
  Q3 -->|No| END
  END["Keep production code in src/ and separate verification fixtures"]
```

<a id="公開入口"></a>

## Public Entry Points

For local interactive development, follow the [LINE Guide](../docs/development/integrations/line/README.md#本機開發) to start the Emulator, seeds, and LINE HTTP simulator. Start Vite separately and verify browser behavior manually with isolated test identities. Webhook fixtures undergo production signature verification of the raw body. [Command Definitions](../package.json)

<a id="命名規範"></a>

## Naming Conventions

Name by platform, event, and data scenario, distinguishing fixture, seed, simulator, and config; do not create unnecessary fake data generation layers.

<a id="狀態與快取管理"></a>

## State and Cache Management

Initial data must be reproducible and cases isolated; writes are limited to the local Emulator. Check retry and parallel results against test contracts. Simulated delivery records are not production platform evidence.

<a id="line-訊息模擬範圍"></a>

### LINE Messaging Simulation Scope

- [Message Retries](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/) are scoped to a single simulator instance. Within 24 hours of first acceptance, retrying the same key returns 409 and the original request ID. Push also retains ordered message IDs and [Applicable Quote Tokens](https://developers.line.biz/en/docs/messaging-api/get-quote-tokens/). After expiration, requests can be accepted again. Restarting the instance does not preserve receipts.
- Verification endpoints and actual deliveries share message-count and general text-length checks. Multicast is limited to 1–500 user IDs. Push and Multicast count at most one statistics unit. Rejection does not consume retry keys or quota.
- Default and Scoped test identities can use their own synthetic Access Token to query UserInfo and request service notification tokens. Token formats and validity are limited to local test data.
- [Contract Tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/line-api-contract.test.ts) verify local responses and observable side effects. Complete message object fields, actual delivery, billing, and real user eligibility still require platform acceptance.

<a id="mini-app-帳戶與查詢"></a>

## Mini App Accounts and Queries

Synthetic test accounts and LIFF Mock provide login scenarios; Mock Profile is not a trusted Principal, and resource authorization and queries must use production entry points and corresponding SDK identities.

<a id="錯誤處理"></a>

## Error Handling

Simulate required success, rejection, retries, and unsupported cases; fail immediately when local configuration is missing, never fall back to production services, and preserve original diagnostics.

<a id="開發範例"></a>

## Development Example

[seed.ts](firebase/firebase-seed.mock.ts) uses [require-emulators.ts](firebase/firebase-require-emulators.mock.ts) to check all three loopback addresses for Auth, Firestore, and Storage before creating test identities, then verifies the Firebase demo project. [line-webhook.ts](fixtures/fixtures-line-webhook.mock.ts) supplies signature test data.

<a id="機械化驗收"></a>

## Mechanical Acceptance

| Check                                                      | Passing Condition                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------- |
| pnpm check:env:firebase                                    | All three Emulators available with correct targets            |
| Affected Node / Emulator tests                             | Reproducible data, isolation, and rejection                   |
| LINE protocol and signature verification tests             | Comply with tested protocol coverage                          |
| pnpm build and manual artifact inspection (wiring changes) | Production artifact isolation                                 |
| Real platform difference records                           | Simulation does not substitute for actual platform acceptance |

<a id="驗收"></a>

## Verification

Follow [LINE](../docs/development/integrations/line/README.md) and [LIFF Mock](../docs/development/integrations/line/liff/mock/README.md) guidance for acceptance; production write credentials and real data are prohibited.
