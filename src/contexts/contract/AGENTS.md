# Contract

- **MUST** Test fixed evidence revisions, changed content under the same requestId and concurrent appends to the same revision for registration and amendment.
- **MUST** Verify same-repository scope and both subject and work endpoints when changing traceability; reread historical baselines after closing source Issues.
- **MUST** Verify Repository read access and resolve baselines and traces in one snapshot for detail reads. Verify that summary-only eligibility cannot retrieve lists or details after full read access is revoked.
- **MUST** Keep Baseline, ContractItem and Evidence in the contract module; preserve fixed revisions and compatible historical registration receipts. Update Issue Trace through its own relationship transaction. [Model](model.md) · [Ports](ports.md)
