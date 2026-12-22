<a id="平台與外部能力"></a>

# Platform and External Capabilities

[Current Architecture · External SDK Packages](../../../docs/development/architecture.md#外部-sdk-套件)

See [Firebase Integration](firebase/README.md) for ownership of Firebase Web SDK, deployment, and emulators; see [Firebase Admin](firebase-admin/README.md) for privileged server capabilities.

See [OpenAI integration](openai/README.md) for provider-specific responsibilities.

Location tools use the browser Geolocation API directly. [Location Tools](../../interfaces/app/features/geolocation/geolocation-public.entry.ts)

Locate integrations by provider, capability and runtime. Business inputs, results, and resource authorization belong to the source Context.

<a id="具名入口"></a>

## Named Entry Points

Import each named capability directly from its implementation. Browser callers use [Firebase Web](firebase/client/), [Maps](google-maps/google-maps-interactive-map.browser.ts) and [LINE Mini App](line/mini-app/) within the browser allowlist. Bootstrap selects named server functions within the provider boundary. Keep native transactions private to the technical layer.

Both sides retain named Firestore APIs. Browsers must not load the server entry point. The platform internally depends on implementations directly; Feature and Bootstrap retain named imports, source Ports, and lazy loading.

<a id="能力矩陣"></a>

## Capability Matrix

Consult the available capabilities and limitations by use case. Production deployments and external services still require their own acceptance.

| Native Capability / Protocol                                                    | Purpose and Consumers                                                                                     | Guarantees Not to Infer / Acceptance                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Firebase Admin App / Google Auth / Vercel OIDC                                  | Admin App and federated identity for Auth, Firestore, and Storage                                         | Fully validate the environment and fix the App lifecycle; obtaining a service account does not imply business authorization. Production WIF requires acceptance in an authorized deployment. Contract                                                      |
| Firebase Auth / App Check                                                       | IAM, Account, and LINE login use identity verification and Session                                        | Verification, revocation, source-account existence, and source authorization are separate; App Check does not replace authorization. Platform Acceptance                                                                                                   |
| Firestore Transaction / read-only snapshot                                      | Persistence, knowledge entries, Issue, and LINE delivery eligibility share transaction scopes             | The SDK determines atomic commit, rollback, isolation, and retries; scope cannot persist across attempts. Transaction Acceptance                                                                                                                           |
| Firestore Query / Snapshot                                                      | Server-side paginated reads, browser subscriptions to a collection or single change document              | Pagination is not complete data coverage; cached and pending writes are not source truth, and observer lifecycle is independent of current eligibility. Web SDK Acceptance Browser Acceptance                                                              |
| Cloud Storage JSON API                                                          | Content documents, revisions, and LINE attachments                                                        | Native creation preconditions, bounded time limits, cancellation; Storage and Firestore are not within the same atomic transaction. [Provider Preconditions](https://cloud.google.com/storage/docs/request-preconditions) · Storage Acceptance             |
| Telegram Bot API                                                                | [Optional Private Chat Webhook](../../bootstrap/operations/telegram/telegram-public.server.ts)            | [Private chat /ping, Callback Query, and Mini App verification](telegram/README.md) use Firestore deduplication only for diagnostic replies; identity verification does not bind accounts.                                                                 |
| LINE Login / LIFF                                                               | Account and Firebase Session verify ID Token and user data                                                | Audience, issuer, expiration, Provider, Channel, and original session; SDK client profile is not a trusted principal. Protocol                                                                                                                             |
| LINE Webhook / Messaging                                                        | Handle group chat and Repository notifications through Inbox and Outbox after signature verification      | Raw-byte signature verification, event deduplication, fixed Retry Key; [Acceptance Evidence](line/messaging/delivery/line-retry-protocol.server.ts) is not actual delivery, and the 24-hour window is constrained by the native protocol. Webhook · Worker |
| LINE Service Message                                                            | Notification Session and sender                                                                           | Token rotation and quota are independent of Messaging Retry Key; no production activation or delivery entry point currently exists. LINE Contract                                                                                                          |
| LINE Rich Menu / native API                                                     | CLI and release workflows                                                                                 | External configuration changes and releases require independent authorization.                                                                                                                                                                             |
| OpenAI Responses / Transcription / Embeddings                                   | Content, Repository and Conversation use structured responses, transcription and semantic vectors         | Bounded inference deadlines and model output validation; `store: false` does not guarantee zero retention, and retries that incur duplicate charges are not automatic. Tool Acceptance                                                                     |
| [Google Calendar public iCal](google-calendar/google-calendar-taiwan.server.ts) | [Taiwan participation calendar](../../bootstrap/operations/workforce/workforce-taiwan-calendar.server.ts) | Fixed public zh-TW feed. One HTTP attempt, no credentials. Only confirmed one-day events. Transport or decode failure rejects the read. [Decoder checks](../../../tests/oracles/integration/integration-google-calendar.oracle.test.ts)                    |
| CWA / Maps REST, Maps Browser SDK                                               | Repository locations, addresses, maps, and weather forecasts                                              | HTTP status, response schema, or image validation; maps and forecasts are not domain authorities. Tool Acceptance                                                                                                                                          |

Direct server Fetch uses [Single HTTP Request](../http/request/http-upstream.server.ts); AST prohibits bypasses. The platform manages SDKs, authentication, deadlines, result classification, retries, and data limits.

Locally check targets, credentials, initialization, snapshots, and transport retries → Do all gaps have implementation evidence or named decisions?; Do all gaps have implementation evidence or named decisions? (No) → Pause expanding the migration; Do all gaps have implementation evidence or named decisions? (Yes) → Evaluate shared needs for persistence, delivery, execution, and observability; Locally check targets, credentials, initialization, snapshots, and transport retries → Verify production WIF, App Check, LINE, and Maps on real devices separately.

Platform and sources share the [Common Executor](firebase-admin/firestore/firebase-admin-native-transaction.server.ts), each determining its own commit boundaries. Redis, generic CRUD, or global work frameworks require measurement or consumer evidence.

<a id="驗收"></a>

## Verification

Run `pnpm check:dependencies` for module boundaries. Inspect production output and browser requests for unexpected SDKs. Verify behavior with isolated emulators where applicable.
