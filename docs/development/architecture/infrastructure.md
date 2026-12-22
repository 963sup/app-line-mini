# Infrastructure implementation

<a id="infrastructure-技術實作"></a>

Implementations may be shared for the same technical responsibility and lifecycle. Technical modules validate external responses, return results under Port contracts, retain original diagnostics, and limit external disclosure. Each owner retains its source semantics, rejection conditions, and redelivery effects.

| [Technical location](../../../src/infrastructure/README.md#職責矩陣) | Integration approach                                                                                                                                                                                      | Responsibilities to keep separate                                                                                           |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `http/`                                                              | Transport middleware and request and response handling                                                                                                                                                    | Routes own URL and protocol mapping. Integration owns platform retry conditions.                                            |
| `persistence/`                                                       | Implement Ports by data owner. Read, write, convert, and persist within the authorized transaction scope.                                                                                                 | Never expose collections from other Contexts. The source’s `src/contexts/collections.json` determines collection ownership. |
| `messaging/`                                                         | Event Bus manages event records, pending deliveries, and acknowledgments. Command Bus manages existing job coordination and leases.                                                                       | Sources determine event meaning. Consumers determine subscriber effects.                                                    |
| `execution/`                                                         | Only server-side Bootstrap injects named jobs and stop signals from [`poll.server.ts`](../../../src/infrastructure/execution/execution-poll.server.ts). Execute jobs sequentially and drain current work. | Background scheduling grants no permission for UI polling.                                                                  |
| `integrations/`                                                      | Encapsulate SDKs, platform protocols, credentials, transaction runners, and external I/O.                                                                                                                 | User eligibility, target resources, and business policies stay in use cases.                                                |

<a id="外部-sdk-套件"></a>

## External SDK packages

Separate [browser modules](../../../src/infrastructure/integrations/firebase/client/) and [server modules](../../../src/infrastructure/integrations/firebase-admin/README.md) by runtime. Existing narrow entry points and lazy loading control startup costs. Bootstrap obtains shared Firestore, transaction scopes, and the Unit of Work from server entry points. Within the technical layer, depend directly on required implementations to avoid importing aggregate entry points back into their components.

| Runtime       | Allowed dependencies and restrictions                                                                                                                                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser       | LINE MINI App integration uses `@line/liff`, Firebase Client uses the Web SDK, and maps load the Maps JavaScript API on demand. Settings are limited to public fields. Existing Bot SDK type references in Rich Menu `grid.ts` must cause no runtime loading.                             |
| Server        | LINE Integration uses `@line/bot-sdk` or named HTTP APIs, Telegram uses `grammy`, and Firebase Admin uses `firebase-admin`. Federated identity also uses `google-auth-library` and `@vercel/oidc`. Persistence and Event Bus use Firestore technical types and implementations as needed. |
| Platform HTTP | The respective Integrations handle credentials, responses, timeouts, and safe retry conditions for CWA, Maps REST, OpenAI, and selected LINE operations.                                                                                                                                  |

Browsers must never load server implementations, Admin SDKs, private settings, or credentials. Only LINE Integration may reference LINE SDKs directly, including types, re-exports, and lazy imports. Confirm isolation using Import Protection, production bundles, and actual requests. [Platform capabilities and restrictions](../../../src/infrastructure/integrations/README.md#能力矩陣)

## Shared transaction constraints

- **MUST** Select one transaction executor per consistency boundary; strongly consistent cross-Context operations (reads and writes) share one opaque Core TransactionScope through source Ports, including authorization and necessary writes under competition.
- **MUST** Reuse Core's transaction protocol and shared Infrastructure executor for new/refactored entries; establish missing contracts with actual consumers and verification. Use readFirestoreSnapshot for read-only Firestore snapshots.
- **MUST NOT** Create per-Context transaction frameworks or open native Firestore transactions outside the shared executor.
