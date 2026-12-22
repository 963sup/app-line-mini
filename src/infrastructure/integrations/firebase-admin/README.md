# Firebase Admin Integration

[Current architecture · External SDK packages](../../../../docs/development/architecture.md#外部-sdk-套件)

Initial → Active: SDK enters callback, create new Scope; Active → Active: Nested collaboration on same database reuses Scope; Active → Expired: Callback returns or throws; Expired → Active: SDK retries, create another Scope; Expired → Rejected: Attempt to reuse expired Scope; Expired → End: SDK ends transaction; Rejected → End.

[Firebase](../firebase/README.md) manages Web SDK, Security Rules, indexes, and Emulator startup. The following server capabilities share the same target configuration.

Verify project, credentials, and endpoints; fix Admin App target environment; Auth and Session; Firestore; Storage REST.

[App](firebase-admin-app.server.ts) · [Target](firebase-admin-environment.server.ts) · [Federated identity](firebase-admin-workload-identity.server.ts) · [Auth](auth/firebase-admin-identity.server.ts) · [Session](../../../contexts/governance/adapters/inbound/http/iam/identity/firebase-session.http.server.ts) · [Firestore](firestore/firebase-admin-firestore.server.ts) · [Native transactions](firestore/firebase-admin-native-transaction.server.ts) · [Scope](firestore/firebase-admin-transaction-scope.server.ts) · [Storage](storage/firebase-admin-objects.server.ts)

[Batch document reads and pagination](firestore/firebase-admin-query-documents.server.ts) retain original transaction and field masks. Fixed lists return snapshots in request order; callers determine exists when document is absent.

Share only the pure [Emulator address contract](../../../environments/environment-emulator.config.ts) from the environment layer. Bootstrap imports [the Firestore handle](firestore/firebase-admin-firestore.server.ts) and [work units and snapshots](firestore/firebase-admin-unit-of-work.server.ts) directly; source Contexts continue to own authorization and data.

[Shared project wiring and verification](../firebase/README.md)
