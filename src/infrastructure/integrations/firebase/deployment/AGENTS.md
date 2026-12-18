# Firebase deployment contracts

- **MUST** Reference versioned Rules and indexes from root `firebase.json` and verify the same Rules in Emulators. Maintain composite indexes for named query filtering, sorting and pagination. Check existing consumers before removing indexes.
- **MUST** Derive client access from source Context public data contracts; constrain paths, actors, operations and writable fields individually. Keep unopened paths and operations denied.
- **MUST NOT** Relax Rules to make queries pass; Firestore query constraints must prove all possible results are readable.
- **MUST** Verify changed Rules using corresponding Client identities and allowed/denied cases, covering applicable anonymous access, cross-owner access, field mutations and query boundaries. Reread rejected writes to confirm unchanged data.
- **MUST** Verify target Firebase project, database, Bucket and current configuration version before production deployment; confirm active state afterward. [Firebase wiring](../README.md)
