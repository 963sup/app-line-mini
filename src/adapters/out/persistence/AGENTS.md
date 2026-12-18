# Persistence

- **MUST** Map records and enforce source-defined versions and conditional writes within the same opaque transaction attempt. Test rollback, conflicts and rereads.
- **MUST NOT** Open nested transactions, retain a scope across retries or invent eligibility rules. Native Firestore handling remains in the registered Infrastructure executor and storage adapters under the shared executor contract.
