# IAM

- **MUST** Evaluate Owner namespace entry separately from individual resource action eligibility. Reuse IAM roster and valid Owner evaluation; derive resource roles from source facts.
- **MUST NOT** Use Summary Grants for non-summary permissions.
- **MUST** Test valid members, direct roles, summary-only readers and revoked users separately when changing authorization sources; use current source generations.
- **MUST** Accept invitations and write grants in one transaction; after resend, verify an old attempt cannot accept the new invitation.
- **MUST** Use roster and Team from the same Account version for team eligibility transfers; new authorization policies reuse source snapshots, and commands retain Account version-conditional writes. [Model](model.md) · [Ports](ports.md)
