# Project

## Boundary review

- **MUST** Identify the planning decision that changes and apply the [Project domain decisions](domain/AGENTS.md). Separate the proposed scope, priority, dates and required inputs from the source work and any actual resource commitment.
- **MUST NOT** Let a planning assignment create a membership, reserve capacity or authorize execution.
- **SHOULD** Change the plan while holding the source work constant, then change the source while holding the plan constant. Check what each viewer can still see.
- **MUST** Check planning transitions independently from Issue closure and personal Todo completion.

- **MUST** Own planning Items, drafts, fields, views and independent ProjectTask lists. Follow [GitHub Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects) for Issue references and [draft conversion](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/converting-draft-issues-to-issues) for destination selection. Consume current IAM and Repository contracts. Inclusion never transfers Issue ownership or grants source access. [Charter](CONTEXT.md) · [Ports](ports.md)
- **MUST** Resolve Project management and the current Owner version in Application. Verify the same version at commit. Keep lifecycle, draft, field and view replay decisions in Domain. Test stale writes and replay after source revocation.
- **MUST** Keep conversion coordination and viewer-specific Item projection in Application. Verify details and counts at both source read-eligibility levels, including revoked and archived items across pages. Preserve Item identity.
- **MUST** Keep Project inclusion independent of Repository navigation links per [Resource Relationship](../domain-map.md#resource-relationship). Persist relationships using Item and source identities. For each item, verify source Issue detail and current target Repository read access. Resolve Issue titles, numbers and state only at read time under the viewer’s source eligibility.
- **MUST** Preserve independent User or Organization ownership of Projects. Distinguish same-number Issues from multiple Repositories by stable Issue ID; Project owns field definitions and Item owns values. For field or projection changes, verify multiple Repositories, cross-Owner access, source revocation, value isolation for the same Issue across Projects and source survival.
- **MUST** Route edits to referenced Issue facts through authorized Repository operations. Verify that changing planning fields alone, archiving or removing an Item leaves the Issue intact.
- **MUST NOT** Restrict Project containers by Repository ID or require navigation Links for inclusion.

- **MUST** Apply [task handover](domain/task/AGENTS.md) and [draft promotion](domain/project-item/AGENTS.md) constraints to their source operations and consumers across paths.

## L3 authority review

- **MUST** Apply [Collaboration](../collaboration/AGENTS.md) alongside the current charter. Keep planning revision, task lifecycle and source reference distinct.
- **MUST NOT** Make a saved view authoritative for progress or source eligibility.
- **SHOULD** Recheck source visibility after transfer with unchanged project revision.
