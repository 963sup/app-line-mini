# Project

- **MUST** Own Items, plans and views. Consume current IAM and Repository contracts. Inclusion never transfers Issue ownership or grants source access. [Charter](CONTEXT.md) · [Ports](ports.md)
- **MUST** Resolve Project management and the current Owner version in Application. Verify the same version at commit. Keep lifecycle, draft, field and view replay decisions in Domain. Test stale writes and replay after source revocation.
- **MUST** Verify details and counts using both source read-eligibility levels when changing inclusion, archival or views; preserve Item identity.
- **MUST** Cover concurrent success and replay after removal when promoting drafts. Check Project management and destination Repository Issue creation eligibility; compare eligible non-destination-Owner collaborators with summary-only readers.
- **MUST** Keep Project inclusion independent of Repository navigation links per [Resource Relationship](../domain-map.md#resource-relationship). Persist relationships using Item and source identities. For each item, verify source Issue detail and current target Repository read access. Resolve Issue titles, numbers and state only at read time under the viewer’s source eligibility.
- **MUST** Preserve independent User or Organization ownership of Projects. Distinguish same-number Issues from multiple Repositories by stable Issue ID; Project owns field definitions and Item owns values. For field or projection changes, verify multiple Repositories, cross-Owner access, source revocation, value isolation for the same Issue across Projects and source survival.
- **MUST NOT** Restrict Project containers by Repository ID or require navigation Links for inclusion.
