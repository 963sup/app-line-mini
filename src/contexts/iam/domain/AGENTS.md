<a id="iam--資格判定"></a>

# IAM · Eligibility decisions

- **MUST** Use the [model](../model.md) to determine identity, roster membership, relationships, and action-specific eligibility separately. Change the scope or generation for the same Actor and verify that old evidence becomes invalid while independently valid authorization remains effective.
- **MUST** Determine group presence evidence separately from resource operation eligibility. Verify that older or simultaneous presence events cannot overwrite existing evidence and that restored presence cannot restore revoked resource permissions.
- **MUST** For Relationship changes, apply the matching [access](relationship/access/AGENTS.md), [invitation](relationship/invitation/AGENTS.md), [membership](relationship/membership/AGENTS.md) or [team](team/AGENTS.md) rules to the implementing policies.
