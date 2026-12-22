# Firebase session recovery and LINE sign-in

[IAM](../../domain/iam.model.md#scope)

## Decision

Keep the existing Firebase UID, five-day HttpOnly cookie, client persistence and revocation checks. A LINE subject identifies a binding within the configured provider. Neither a browser hint nor a decoded JWT payload grants access. No new session store, token format or membership cache.

On entry, start a same-origin cookie read alongside Firebase Auth restoration. Do not block either on a fresh LIFF login. Preserve SDK callback consumption before navigation. Client Firestore listeners and HTTP requests must agree on the actor before the shell mounts. Delay protected features, not the required UID comparison.

Render the public frame with the IAM gate. Start Firebase restoration and the cookie probe on mount, alongside any required LINE callback. A normal Web guest loads LIFF only after a sign-in gesture. Telegram launch hints take precedence over LINE hints for SDK isolation. Notify the Telegram bridge when present. [Telegram proof](../../../src/infrastructure/integrations/telegram/README.md) grants no platform session.

Compare browser paint entries with the User Timing marks `mini-app:frame`, `mini-app:session-start` and `mini-app:session-settled`. For LINE callbacks, compare `mini-app:liff-start` and `mini-app:liff-ready` with the session request. Settlement includes failures. Verify successful access separately with the account menu. Compare cold and returning devices separately by entry, using server timing to isolate backend cost.

A cookie-free resume returns an empty private response before loading Firebase Admin. The client still restores Auth and presents a verified ID token when needed. Only a LINE launch warms LINE connections. An optional chat link may take up to 1.2 seconds to request bot metadata before falling back to manual registration instructions. Destination verification remains mandatory.

Use the fixed `iam.timing` stages to separate LINE requests, binding reads, registration transactions, Firebase user setup, profile reads and cookie issuance. A registration transaction includes retries. The account and mint stage includes concurrent eligibility checks. Never sum overlapping measurements or infer a cold start from total request duration alone.

## HTTP contract

Extend the existing POST /api/firebase-session with a distinct JSON body containing only `{"resume":true}`. Require the existing Origin and bounded-body checks. Responses are private and no-store. Return 204 with no Set-Cookie on a hit, carrying encoded UID and display name and the optional locale. A miss returns 204 without identity. Report stale cookie presence without disclosing its contents. Never interpret malformed credentials as resume. Existing ID token POST still verifies revocation and profile and creates the cookie. DELETE still clears it. A provider outage must surface as a failure, never as a successful login.

| Cookie                                      | Client                    | Result                                                                  |
| ------------------------------------------- | ------------------------- | ----------------------------------------------------------------------- |
| Valid and same UID                          | Restored                  | Reuse, no mint, no LINE exchange                                        |
| Missing, expired, rejected or different UID | Restored                  | Verify current client ID token and establish its cookie before mounting |
| Present                                     | Absent                    | Clear orphan before continuing as guest                                 |
| Absent                                      | Absent                    | Guest without DELETE                                                    |
| Any                                         | Fresh LINE exchange       | Establish directly using the new Firebase identity                      |
| Any                                         | Actor changed during read | Discard stale response and reconcile current actor                      |

Do not reuse authorization decisions. Continue checking revocation, profile existence and operation permissions. Explicit logout still clears both sessions. Never log credentials or user identifiers in timing metrics.

## Exchange

Use the JWT audience only to select an allowlisted LINE verifier. LINE verifies the credential and the server checks issuer, audience, expiry and subject. Preserve compatibility for opaque credentials. Read the authoritative binding once for registered users. Reject conflicts. After explicit referral enrollment reread the binding. Run profile and enabled checks concurrently for the resolved UID. Revalidate the profile independently at the Firebase HTTP trust boundary.

## Acceptance

Exercise missing, malformed, cross-origin, disabled, revoked, mismatched, orphaned and replayed sessions. Verify cold and warm requests with Playwright and Firebase emulators. Count issuance separately from recovery. Check registration, callback, sign-out and independent API rejection. Measure server durations with Server-Timing and browser entry duration without secrets. Track warm recovery p95 under 300 ms, usable warm page under 1.5 s and backend login under 1.5 s as production targets, excluding human OAuth time. Local samples cannot certify these targets.

## Platform decision and alternatives

At 984e4e6 the five-day cookie and Firebase Auth already restore in parallel. Focus events can overlap, principal checks are independent and logout is local. GroupScribe 9be7818 renders /g from a seven-day HMAC session and loads LIFF on a miss. Its group membership check remains separate. Our private shell needs the client UID for Firestore. Do not hydrate private data from a cookie alone. Retain Firebase Auth 13.4.0 and Admin 14.5.1. A platform session with optional Firebase needs synchronization, opaque Redis sessions add a remote store, local signatures require independent revocation, and a hybrid duplicates rotation and recovery. None justifies a second authority.

## Contexts and verification matrix

| Priority and owner | Input, output and target                                                                                                                                                                                                     | Evidence                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| A P0 Browser       | Reconcile restored UID with the verified cookie. Coalesce concurrent focus. Hide stale content on identity change                                                                                                            | Cold, warm, mismatch, orphan, failure and retry                                               |
| B P0 HTTP and RPC  | Same-origin guard then explicit Bearer before cookie. Share only concurrent identity reads on the same Request, verifier and credentials. Revalidate after settlement. Each perform call owns current resource authorization | Concurrent reads, header changes, cross-origin, rejected Bearer, replay and separate requests |
| C P1 Client        | Keep App Check at Firebase setup. Defer external LINE initialization until intent, private shell until actor, listeners and storage until consumption. Public SSR never caches a private actor                               | Bundle, cold and warm route activation, listener disposal                                     |
| D P0 IAM           | Provider proof resolves a single account UID. Principal identifies the requester. Selected organization is a scope. Membership and roles inform current operation permissions                                                | LINE registration, referral, conflict, signed webhook, Telegram proof and profile loss        |
| E P0 Firebase      | Checked token and cookie creation, renewal only on miss. Explicit local or account-wide logout                                                                                                                               | Tamper, expiry, disabled, revoked, mismatched actor, multiple tabs                            |
| P0 Workers         | Webhook signatures or service credentials, no inherited browser authority. Recheck delivery eligibility and replay guards. Keep daily schedule                                                                               | Provider, delivery and deduplication contracts                                                |
| P0 Persistence     | Client Rules require active profile and resource eligibility. Storage client denied. Admin access still requires source authorization                                                                                        | Access withdrawal and tenant isolation                                                        |

<a id="diagram-01"></a>

```mermaid
stateDiagram-v2
    [*] --> Recovering
    Recovering --> Guest: no client
    Guest --> Recovering: provider proof
    Recovering --> Active: same verified actor
    Active --> Recovering: focus or identity change
    Active --> Guest: logout
    Active --> Restricted: suspended or revoked
    Recovering --> Restricted: rejected or offline
    Restricted --> Recovering: retry or reauthenticate
```

<a id="diagram-02"></a>

```mermaid
sequenceDiagram
    participant UI as Browser
    participant API as Session adapter
    participant Auth as Firebase
    participant IAM as Account
    UI->>API: Resume session from cookie
    API->>Auth: Verify cookie and check for revocation
    API->>IAM: Require live profile
    API-->>UI: Actor or no session
    opt Confirmed logout everywhere
        UI->>API: Same-origin DELETE with scope and ID token
        API->>Auth: Verify cookie and token
        API->>IAM: Require matching eligible UID
        API->>Auth: Revoke refresh grants
        API-->>UI: Clear cookie on success
        UI->>Auth: Clear persisted login
    end
```

## Threats, lifecycle and compatibility

- A LINE binding is unbound, registered or conflicting. Telegram pairing progresses from issued to pending to linked and then closed by the owner. Require current bot, chat, both binding directions, existing profile and enabled account. A signed Mini App proof is read-only. No join by display attribute. Recovery needs fresh provider authentication with the original binding. Never silently replace links.
- Plain DELETE stays browser-only. An explicit confirmed action sends X-Session-Scope set to all with a Firebase Bearer token and matching cookie. Derive the target only from verified credentials. Reject foreign origins and unknown scopes. A failed response is not proof of revocation. Keep retry available. Audit outcome labels without credentials or identifiers.
- Firebase rotates ID tokens and checks revocation on server reads. Direct Rules clients may retain valid tokens until refresh. Account-wide logout does not revoke LINE consent or promise immediate disconnection of every listener. Do not add a device registry or change persistent formats. Roll back callers before the additive server behavior.
- Preserve Operation IDs and public routes. No deployment or migration. Compare five discarded warmups and 100 emulator handler samples, then one cold and ten warm development browser entries, nearest-rank percentiles. Distinguish measured requests from inferred storage operations and production targets.

## Entry inventory and regression gates

The review at 984e4e6 found 51 HTTP route modules and 87 server function modules. Trace each route through its handler imports and each server function through its operation call. 43 HTTP modules and 83 server function modules reach withPrincipal. Classify the other entries separately.

| Entry                                                | Authority                                                                  |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| firebase-token, firebase-session                     | Verified external credential or current Firebase proof, same-origin checks |
| line/webhook, telegram/webhook                       | Provider-specific webhook authentication, receipt and linked subject       |
| telegram/identity                                    | Expiring signed proof, optional link status only                           |
| internal/retry-repository-events                     | Maintenance credential and bounded jobs                                    |
| Project and Repository public-container HTTP and RPC | Public projections from source use cases                                   |
| IAM public summary RPC                               | Public directory projection                                                |
| Rich Menu PNG RPC                                    | Validated rendering input, no account grant                                |

Ten application loader sites and 25 before-load hooks handle public titles, container projections and navigation constraints. Before-load redirects and the server function no-store middleware confer no authority. Keep request input checks at the adapters and use the operation inventory for per-resource contracts. The architecture and emitted bundle checks prohibit eager exchange and all-session confirmation code. Playwright verifies that warm navigation does not request the exchange module.

### Evidence boundaries

Review the [Firebase session guidance](https://firebase.google.com/docs/auth/admin/manage-sessions), [cookie model](https://firebase.google.com/docs/auth/admin/manage-cookies), [client persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence), [LINE user data](https://developers.line.biz/en/docs/liff/using-user-profile/), [Telegram proof validation](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app) and [TanStack authentication](https://tanstack.com/start/latest/docs/framework/react/guide/authentication) when changing verification. The emulator proves local protocol outcomes only. An active LINE session can authenticate again after workspace logout. To respond to upstream compromise, also secure the provider account.
