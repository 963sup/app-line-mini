<a id="firebase-整合"></a>

# Firebase Integration

[Current Architecture · External SDK Packages](../../../../docs/development/architecture.md#外部-sdk-套件)

<a id="檔案與執行環境"></a>

## Files and Runtimes

integrations / firebase / client / auth / firestore / app.browser.ts / emulator.browser.ts / deployment / emulators / firebase-admin / auth / firestore / storage / app.server.ts / environment.server.ts / workload-identity.server.ts。

| Directory                                    | SDKs, Users, and Trust Boundaries                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client/`                                    | Browsers use Firebase Web SDK. Browsers with a configured site key share the App after successful App Check registration. IAM uses Auth for login and logout; data-owner Adapters create Firestore queries and decode documents. Public Web configuration may enter the browser, while service account credentials are server-only. |
| `client/firestore/`                          | Collection subscriptions write server-confirmed snapshots to TanStack DB Collections; cached or pending-write snapshots clear the view. [Document Listeners](client/firestore/firebase-change-signal.browser.ts) ignore these two snapshot categories, notifying callers only on first confirmation or when `changedAt` changes.             |
| `firebase-admin/`                            | Node servers share Admin Apps by project. Auth checks revocation, manages accounts, and issues tokens; Firestore provides the database and transaction scopes valid during callbacks. Admin has IAM privileges, and Context use cases handle actor and resource authorization.                                                      |
| `firebase-admin/workload-identity.server.ts` | Vercel OIDC obtains short-lived credentials through Google STS and service account impersonation. Admin Apps own their respective GoogleAuth and Firestore clients, isolated per App.                                                                                                                                               |
| `firebase-admin/storage/`                    | Repository file Adapters read and write objects through Cloud Storage JSON API, obtaining short-lived access tokens with Admin App credentials. Uploads prevent overwrites through generation preconditions. Emulators use a separate bucket and loopback.                                                                          |
| `deployment/`                                | Firebase CLI reads root `firebase.json`, referencing Firestore Rules, composite indexes, and Storage Rules. Source Contexts maintain business collection and index requirements.                                                                                                                                                    |
| `emulators/`                                 | Pure address validation can be shared by Vite, SDKs, and tests. Shell commands launch isolated demo projects; Web SDK-specific emulator initialization belongs in `client/emulator.browser.ts`.                                                                                                                                     |

[Session HTTP Adapter](../firebase-admin/auth/firebase-admin-session-http.server.ts) verifies Firebase ID Tokens, creates or clears Cookies, and confirms continued account existence through an injected query when reading sessions.

<a id="專案與憑證選擇"></a>

### Project and Credential Selection

| Runtime                   | Apps, Credentials, and Endpoints                                                                                                                                                                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Firebase Emulator         | Web uses the named `demo-app-line-mini` App. Admin requires valid loopback settings for Auth, Firestore, and Storage together before obtaining SDKs; Storage REST uses the same setting and `demo-app-line-mini.appspot.com`.                                |
| Real-device development   | The `line-development` Web SDK uses `VITE_FIREBASE_*` settings. Server uses development project `FIREBASE_PROJECT_ID` and ADC; specify custom or legacy buckets with `FIREBASE_STORAGE_BUCKET`.                                                              |
| Production Web and Server | Web uses the registered production App, with reCAPTCHA Enterprise enabled on the production domain. Vercel server uses OIDC federated identity; Production rejects Emulator. Storage defaults to `<projectId>.firebasestorage.app` for the selected project. |

<a id="新增檔案的歸屬"></a>

### Ownership of New Files

Separate Firebase Web SDK, CLI deployment and Emulator, and privileged SDKs, credentials, and Storage REST of Firebase Admin by trust boundary. Then place files by actual product such as Auth, Firestore, or Storage. Cross-product App initialization stays at each SDK root. App Check registers during Web App initialization; split modules only when independent consumers exist.

Dependencies point from App composition and each Context Adapter to Integration. Adapters own document paths, serialization, queries, and subscription scope; use cases own business authorization. Integration may use Infrastructure's opaque transaction scope. Browser users are constrained by Rules, while Admin and Storage REST use Google IAM. App Check tokens attest request origin; Firebase Auth provides actor identity. Start Server Function and HTTP entry points must still verify identity and target resource.

| Capability     | Wiring                                                                                                                                                                                                                                                                                                                            |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication | Exchange LINE identity for a Firebase Custom Token on the server. After Web SDK login, the server verifies ID token and creates a Session Cookie; the server verifies ID token or Cookie.                                                                                                                                         |
| Firestore      | Contexts maintain documents, queries, and transactions. [Rules](deployment/firestore/firestore.rules) separately restrict personal data and workspace access signals; legacy directories and Repository change documents are no longer exposed. [Client Protocol](../../../../docs/development/operations.md#firebase-用戶端協定) |
| Cloud Storage  | Files originals are uploaded/downloaded through the server after source-repository authorization; Firestore stores revision metadata. Production service accounts require object read, write, and cleanup permissions in the target Bucket. [Object Rules](deployment/storage/storage.rules)                                      |
| App Check      | Register reCAPTCHA Enterprise during Web Firebase SDK initialization; SDK obtains and refreshes tokens for service requests. Production token exchange and service enforcement are confirmed during release acceptance.                                                                                                           |
| Emulator Suite | Auth, Firestore, and Storage use local configuration, with Firestore sharing Rules with deployment. Emulator startup scripts disable SDK cloud host detection using `METADATA_SERVER_DETECTION=none`, allowing offline Worker startup. [Environment Configuration](../../../../firebase.json)                                     |

See `AGENTS.md` for Web SDK, deployment, and Emulator rules, and Firebase Admin for privileged implementation. [Firebase Auth](https://firebase.google.com/docs/auth) · [Firestore Queries](https://firebase.google.com/docs/firestore/query-data/queries) · [Transactions](https://firebase.google.com/docs/firestore/manage-data/transactions) · [Security Rules](https://firebase.google.com/docs/firestore/security/get-started) · [Emulator Suite](https://firebase.google.com/docs/emulator-suite)

<a id="跨域原子性"></a>

## Cross-domain Atomicity

- Account deletion use case → Firestore: Atomically revoke access and save cleanup work when deleting a personal account
- Cleanup scheduler → Firestore: Claim committed work
- Firestore → Cleanup scheduler: Current claim version
- Cleanup scheduler → Firebase Auth: Delete original UID
- If: Deleted or UID no longer exists
  - Cleanup scheduler → Firestore: Acknowledge completion using the claim version
- Otherwise: Scheduling interrupted
  - Note (cleanup scheduler, Firestore): Reclaim when work becomes available again

Sources open transactions through the shared executor, enqueueing writes only after all dependent reads finish. External I/O executes after successful commit. [Transaction Scope](../firebase-admin/firestore/firebase-admin-transaction-scope.server.ts) · [Lifecycle and Rollback Tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

[Cleanup and Scheduling](../../../bootstrap/events/bootstrap-repository-event-bus.server.ts) is protected by `CRON_SECRET`. Registration after deletion uses a new UID.

<a id="正式用例的資料路徑"></a>

## Data Paths of Production Use Cases

The following business data resides in Firestore. Here, server means the use case verifies Firebase identity and resource permissions before access. The last column links test cases; release approval requires execution results for that version.

| Production Use Case                      | Authorization Location                                                                    | How the Screen Receives Updates                                                          | Acceptance Case or Gap                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LINE registration and login              | Server verifies LINE identity; Firebase Auth issues login credentials                     | After Web SDK login, server verifies ID token and creates Session Cookie                 | [Concurrent Registration and Session (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/firebase/line-identity.spec.ts); real devices require separate acceptance                                                                                                           |
| Account directory and IAM revocation     | Server checks membership; Rules protect permission-change notifications                   | Notification triggers a Query reread of accounts and teams                               | [Clear Screen and Reject Old Operations after Revocation (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/firebase/projects.spec.ts)                                                                                                                                      |
| Personal Repository list                 | Server verifies signed-in user and Owner                                                  | Named directory Query, reread after commit                                               | [Creation and Readback (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repositories.spec.ts)                                                                                                                                                                     |
| Organization Repository list             | Server checks organization, team, and resource permissions                                | Query by Owner, team, and specified repository                                           | [Source Revocation (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-access.spec.ts)                                                                                                                                                                        |
| Repository collaboration and global list | Named operations check permissions each time; legacy change documents reject reads/writes | Reread on local operation, manual refresh, page reentry, foreground return, or reconnect | [Two-user Readback (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts) · [Retired Rules (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-change-signal.test.ts) |
| Project sidebar and inclusion            | Server checks Project permissions; inclusion additionally checks source Issue             | Sidebar uses Query, rereads after writes                                                 | [Workspace Readback (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/firebase/projects.spec.ts) · [Cross-repository Inclusion (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts)      |
| Account directory search                 | Server filters by visibility scope                                                        | Query by search terms and workspace                                                      | [Publish and Withdraw (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repositories.spec.ts)                                                                                                                                                                      |
| Repository inbox                         | Server checks recipient and source permissions                                            | Query, reread after status update                                                        | [Read-state Persistence and Source Navigation (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/mini-app-navigation.spec.ts)                                                                                                                                       |

<a id="放行規則"></a>

### Release Rules

- **MUST** confirm use case and owner for new capabilities first. Record environment, version, results, and gaps from production entry points. [Firebase Acceptance Guide](../../../../docs/development/integrations/firebase.md)

<a id="line-身分與首次註冊"></a>

### LINE Identity and First Registration

<a id="身分交換規則"></a>

#### Identity Exchange Rules

- **MUST** `POST /api/firebase-token` accept only LINE ID tokens from same-origin requests. After verifying channel, issuer, and expiration, confirm personal document and valid Firebase account before issuing a Custom Token. [Exchange Entry Point](../../../routes/api/firebase-token/route.ts)
- **MUST NOT** look up an account using a UID supplied by the client.

Verify concurrent registration, retries, unregistered users, Custom Token login and Session handling separately. Production LINE devices and workspaces still require end-to-end acceptance.

<a id="vercel-production-的服務帳戶"></a>

### Vercel Production Service Account

LINE identity exchange and Session use Firebase Admin SDK on a trusted server. Production obtains short-lived credentials through Vercel OIDC and Google Workload Identity Federation. The server reads `GCP_WORKLOAD_IDENTITY_PROVIDER` (full provider resource name) and `GCP_SERVICE_ACCOUNT_EMAIL`. Google provider verifies team issuer, audience, team ID, project ID, and Production subject.

- **MUST** grant the service account permissions required by Firebase Auth and Firestore and the ability to sign Custom Tokens as itself. After configuration changes, test LINE login and Session readback on a new deployment. [Vercel and Google Cloud Identity Federation](https://vercel.com/docs/oidc/gcp)

<a id="firebase-cli-登入"></a>

## Firebase CLI Login

Install Java 21+ first and run `pnpm install --frozen-lockfile`. Local and CI use the same pinned Firebase CLI version. [Official Agent Toolchain](../../../../docs/development/README.md#任務路由矩陣)

For remote operations, log in using `pnpm exec firebase login --no-localhost`, authorize in the browser following terminal prompts, then run `pnpm exec firebase apps:list --project default` to verify access. `default` resolves to `app-line-mini` via this repository's `.firebaserc`. Local emulators use a demo project and separate configuration directory.

<a id="本地-firebase-開發"></a>

## Local Firebase Development

During development, inspect data at `http://127.0.0.1:4000`. `pnpm dev:seed` creates test identities and updates display names in local Emulator. To retain working data, choose import and export-on-exit parameters according to [LINE Local Development](../../../../docs/development/integrations/line/README.md#本機開發).

Stop development services before running `pnpm check:env:firebase`. This checks emulator readiness only. Verify identity, Rules and browser behavior separately with isolated data.

Firestore provides serializable isolation by commit time. Document contention and production throughput require actual load verification. [Firestore UnitOfWork](../firebase-admin/firestore/firebase-admin-unit-of-work.server.ts) · [Official Transaction Isolation](https://firebase.google.com/docs/firestore/transaction-data-contention) · [Index Best Practices](https://firebase.google.com/docs/firestore/best-practices)

Content knowledge entries are written through UnitOfWork. Issue number resolution and LINE delivery eligibility use readFirestoreSnapshot for read-only rereads, not long-term authorization caches or substitutes for in-command authorization. [Architecture Checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/architecture/architecture.ts) prohibit bypassing the shared executor.

[Storage JSON API](../firebase-admin/storage/firebase-admin-objects.server.ts) retains native ifGenerationMatch=0 and immutable revision paths; single HTTP media operations use a 60-second deadline. Downloads inherit HTTP caller cancellation, successful download streams pass to consumers, and other unnecessary bodies are canceled. Upload timeout does not imply no object was created; do not implicitly retry or delete objects that may already be referenced by committed data. Existing source publication and compensation contracts remain unchanged. [Cloud Storage Preconditions](https://cloud.google.com/storage/docs/request-preconditions) · [Storage Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/firebase-storage-boundary.test.ts)

Server target (local) → Auth, Firestore, and Storage must all use valid loopback; Server target (general cloud) → Environment credentials; Server target (Vercel) → Federated identity, no fallback; Server target (mixed, missing settings, or deployment using emulators) → Reject; Auth, Firestore, and Storage must all use valid loopback & Environment credentials & Federated identity, no fallback → Fixed App configuration, restart required for changes.

Google Auth obtains and refreshes tokens, rejecting missing or expired tokens. Web emulators are wired per SDK instance. [Server Environment](../firebase-admin/firebase-admin-environment.server.ts) · [Provider Contract (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/provider-boundaries.test.ts)

[Snapshot Authority](client/firestore/firebase-snapshot-authority.protocol.ts) shares native metadata decisions: caches and pending local writes are not source confirmation. [Actual Web SDK Emulator Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/firebase-client-snapshot-boundary.test.ts) covers disconnection, pending writes, Rules rejection, reconnection, and observer cleanup; production App Check enforcement, Google WIF, and real-device latency still require independent acceptance.

[Joining Existing Transactions and Scope Lifecycle](../../persistence/README.md#交易技術底座) is managed by the shared executor; do not add separate retries. [runFirestoreTransaction](../firebase-admin/firestore/firebase-admin-native-transaction.server.ts) · [Scope / Retry / Historical Snapshot Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/firebase-transaction-boundary.test.ts)
