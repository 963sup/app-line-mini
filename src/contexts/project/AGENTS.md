# Project

- **MUST** Verify details and counts using both source read-eligibility levels when changing inclusion, archival or views; preserve Item identity.
- **MUST** Cover concurrent success and replay after removal when promoting drafts. Check Project management and destination Repository Issue creation eligibility; compare eligible non-destination-Owner collaborators with summary-only readers.
- **MUST** Persist relationships using Item and source identities; resolve Issue titles, numbers and state only at read time under the viewer's source eligibility. [Model](model.md) · [Ports](ports.md)
- **MUST** Keep Project inclusion separate from Repository navigation links per [Resource Relationship](../domain-map.md#resource-relationship); verify source Issue detail and target Repository current read access per item.
- **MUST** Preserve independent User or Organization ownership of Projects. Distinguish same-number Issues from multiple Repositories by stable Issue ID; Project owns field definitions and Item owns values. For field or projection changes, verify multiple Repositories, cross-Owner access, source revocation, value isolation for the same Issue across Projects and source survival.
- **MUST NOT** Restrict Project containers by Repository ID or require navigation Links for inclusion.
