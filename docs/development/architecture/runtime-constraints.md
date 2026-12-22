# LINE integration and runtime constraints

<a id="line-整合與執行環境約束"></a>

LINE provides identity, interaction, and messaging protocols. Account owns account mappings, IAM evaluates eligibility, and source use cases determine business effects. Platform directories do not create new Contexts. Reuse named Integrations and avoid generic services that forward every SDK method.

<a id="line-能力族群與路徑分類"></a>

## LINE capability groups and paths

| User intent or external input                                                | Integration point                                                       | What success proves                                                                                                      |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| LIFF initialization, sharing, scanning, opening windows, and permanent links | Feature uses a Browser Adapter                                          | The device or platform reported an operation result.                                                                     |
| Sign-in, registration, and sessions                                          | Token exchange, Account mapping, Firebase Auth, and Session             | Identity is verified. Resource authorization is still required.                                                          |
| Webhook events and attachments                                               | HTTP entry point, Bootstrap, LINE receiver, and named handler callbacks | Required protocol reception steps completed. Follow-up work may still be pending.                                        |
| Reply, Push, group notifications, and menu operations                        | Source use case or named platform operation uses a server Adapter       | The platform protocol determines acceptance, rejection, or pending reconciliation. Acceptance cannot guarantee delivery. |

Record platform support, application wiring, tested behavior, and real-platform verification separately. The [LINE capability matrix](../../../src/infrastructure/integrations/line/README.md#能力限制與實作矩陣) maintains the full method list and applicability conditions. Service Message has separate Token and quota protocols and currently lacks a production dispatch entry point. Publishing a production Rich Menu requires separate authorization.

<a id="line-身分驗證"></a>

## LINE authentication

| Stage                                                                                                                               | Trusted inputs and decisions                                                                                                                                                                                                      | Output and rejection                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Exchange LINE credentials](../../../src/bootstrap/operations/line-identity/line-identity-line-firebase-token.server.ts)            | The server checks origin, method, and input and verifies the LINE ID Token. Follow the protocol to check the signature or official verification result, issuer, audience, Channel, expiry, and applicable nonce, state, and PKCE. | Look up the UID through [account mapping](../../../src/bootstrap/operations/account/account-line-identity.server.ts). Issue a Firebase Custom Token only when sign-in or registration requirements are met. |
| [Establish a Firebase Session](../../../src/contexts/governance/adapters/inbound/http/iam/identity/firebase-session.http.server.ts) | The browser signs in to Firebase using the Custom Token and sends the resulting Firebase ID Token to the server to verify origin, credentials, and account existence.                                                             | Set the Session Cookie only on success. The three credentials are not interchangeable.                                                                                                                      |
| [Recover a Firebase Session](../../design/platform/session-recovery.md)                                                             | Verify the cookie, revocation status and profile while the Firebase client restores its identity.                                                                                                                                 | A matching UID reuses the existing cookie without extending its lifetime. Resolve absent or mismatched credentials before mounting the workspace.                                                           |
| Subsequent resource authorization                                                                                                   | The server verifies the Session and account and creates a trusted Principal. The source evaluates the Actor, resource, operation, and current state.                                                                              | Return only authorized results. Preserve existing revocation behavior, rejection responses, and redirects to the original destination after sign-in.                                                        |

Never trust a browser-supplied userId, Profile, or unverified Token contents. Across Channels, check the Provider and existing bindings. Never assume identities from different Providers are equivalent or recreate an existing UID when the sign-in entry point changes.

<a id="liff-瀏覽器原生操作"></a>

## Native LIFF browser operations

For native interactions, a Feature uses LIFF through a public Browser Adapter. Distinguish cancellation, rejection, and unsupported operations based on sign-in status, scope, Client, version, and capability availability. Handle GPS, camera access, and similar capabilities through their Web APIs. To persist a fact, issue a separate named server operation. Device reports prove neither authorization nor commit.

Existing direct Firebase access is limited to registered capabilities and scopes permitted by Security Rules. The server authorizes Firebase Admin paths. When an operation has two entry points, verify consistent authorization and invariants for the same identity and resource state.

<a id="line-服務端主動操作"></a>

## Server-initiated LINE operations

Source use cases use server Adapters through injected Ports. Immediate Reply operations are subject to reply conditions and Reply Token restrictions. Individual reply failures must be diagnosable without blocking other processable events. Proactive Push operations require notification eligibility and delivery record checks. Reuse the Retry Key where supported by the API. Keep platform settings and credential management in Integration and use only enabled entry points. [LINE development guide](../integrations/line/README.md)

<a id="line-webhook-接收"></a>

## Receiving LINE Webhooks

On failure, identify the last committed fact. If the source transaction rolled back, retry the same event with its original deduplication key. If a receipt exists, inspect pending reply work and token validity before attempting delivery. A failed reply cannot reopen a committed participation decision. For a failed attachment or digest job, follow the [processing and delivery checks](../integrations/line/conversation.md#diagnostics-and-retries). Recheck eligibility before sending. Never replay a subscription command to repair delivery.

[Bootstrap](../../../src/bootstrap/operations/line-messaging/line-messaging-line-webhook.server.ts) injects named callbacks, and [wiring](../../../src/bootstrap/operations/line-messaging/line-messaging-receive.server.ts) provides signature verification and job selection. The [receiver](../../../src/interfaces/webhooks/line/line-receive.server.ts) can invoke them at runtime without importing Bootstrap.

[Signature verification](../../../src/infrastructure/integrations/line/messaging/webhook/line-signed-body.server.ts) must use the raw body. Never reserialize JSON. Authorize each event according to its source, group governance, and business policy. Handle redelivery and concurrency under the contract using stable identifiers such as destination and `webhookEventId`. Follow the protocol for unknown events.

<a id="m03-批次處理的提交順序"></a>

### Commit order for M03 batch processing

<a id="diagram-11"></a>

```mermaid
flowchart TD
    A[Limit request size] --> B{Verify signature before parsing}
    B -->|Either step fails| X[Reject dispatch]
    B -->|Passed| C[Commit group departures] --> D[Select events] --> E[Persist jobs awaiting scheduling]
    E --> F[Collect conversation sources] --> G[Handle binding requests first] --> H[Process attachments, other follow-up work, and remaining events]
```

A batch may commit multiple times. Stop and report any required step failure. Never acknowledge success before persisting required work. Webhook integration cases

| Batch scenario                                                   | Observable outcome                                                                                                                                       |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Departure from group A and attachment failure in group B         | The committed departure time survives failure and redelivery. An invalid signature must never produce a departure record.                                |
| `lineJobs` commits before Conversation fails                     | Redelivery reprocesses the conversation while preserving existing job IDs and counts.                                                                    |
| Group identification and another group’s attachment in one batch | Complete source collection and identification before parsing attachments. Redelivery after attachment failure still leaves only one verification record. |

Verify group chat collection purposes, retention obligations, and lifecycles separately against the [group message governance contract](../../design/line/SECURITY.md#驗收) and source charter.
