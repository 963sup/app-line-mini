# Firebase Admin Integration

[Current architecture · External SDK packages](../../../../docs/development/architecture.md#外部-sdk-套件)

Initial → Active: SDK enters callback, create new Scope; Active → Active: Nested collaboration on same database reuses Scope; Active → Expired: Callback returns or throws; Expired → Active: SDK retries, create another Scope; Expired → Rejected: Attempt to reuse expired Scope; Expired → End: SDK ends transaction; Rejected → End.

[Firebase](../firebase/README.md) manages Web SDK, Security Rules, indexes, and Emulator startup. The following server capabilities share the same target configuration.

Verify project, credentials, and endpoints; fix Admin App target environment; Auth and Session; Firestore; Storage REST.

[App](app.server.ts) · [Target](environment.server.ts) · [Federated identity](workload-identity.server.ts) · [Auth](auth/identity.server.ts) · [Session](auth/session-http.server.ts) · [Firestore](firestore/firestore.server.ts) · [Native transactions](firestore/native-transaction.server.ts) · [Scope](firestore/transaction-scope.server.ts) · [Storage](storage/objects.server.ts)

[Batch document reads and pagination](firestore/query-documents.server.ts) retain original transaction and field masks. Fixed lists return snapshots in request order; callers determine exists when document is absent.

Share only the pure [Emulator address contract](../firebase/emulators/address.ts) from Firebase. Bootstrap imports [the Firestore handle](firestore/firestore.server.ts) and [work units and snapshots](firestore/unit-of-work.server.ts) directly; source Contexts continue to own authorization and data.

[Shared project wiring and verification](../firebase/README.md)
