# IAM

- **MUST** Evaluate the current source facts using the [Relationship model](../relationship/model.md); source use cases remain responsible for eligibility, legal intent and commit conditions.
- **MUST** Accept invitations and write grants in one transaction; after resend, verify an old attempt cannot accept the new invitation.
- **MUST** Use roster and Team from the same Account version for team eligibility transfers; commands retain Account version-conditional writes.
