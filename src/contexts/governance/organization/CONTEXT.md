# Organization charter

Organization owns User account facts, Enterprise, organization and team rosters, namespace claims, affiliation generations and direct owner assignments. IAM authenticates and evaluates grants.

Retain account.* and iam.member.*, iam.membership.* and iam.teamMembership.* IDs. Registration, invitation acceptance, namespace claims and account creation reuse the caller transaction. Recheck ownership at commit.

[Model](model.md) · [Ports](ports.md) · [Storage](firestore-collections.json)
