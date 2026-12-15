# firebase

- **MUST** Use Auth for identity and App Check for caller provenance; authorize Client Rules and Admin use cases separately. Deny Firestore and Storage access by default.
- **MUST NOT** Use App Check debug tokens in production.
- **MUST** Connect local SDKs to loopback Auth, Firestore and Storage in the same demo project before I/O; stop on disconnection.
- **MUST** Use Firebase Auth Client SDK for frontend login, logout and identity state; use backend for external identity verification, Custom Token issuance and privileged account administration.
- **SHOULD** Use Client SDK directly for queries, live subscriptions and transfers opened by source contracts and fully authorizable by Security Rules.
- **MUST** Reuse existing Firebase Client, Admin and Emulator wiring.

- **MUST** Treat only snapshots with neither fromCache nor hasPendingWrites as authoritative for source projections; clear unconfirmed rows and rebuild on the next authoritative snapshot.
