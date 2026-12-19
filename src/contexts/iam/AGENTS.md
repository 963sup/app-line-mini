# IAM

## Boundary review

- **MUST** Classify a change by the principal, relationship or eligibility it establishes. Apply the [IAM domain decisions](domain/AGENTS.md) when another Context consumes these facts.
- **MUST NOT** Treat every relationship as an IAM relationship. A work dependency, equipment reservation or planning link has its own source rules.
- **SHOULD** Challenge an ambiguous rule by holding the principal and grants constant while changing the target's business state. A rejection caused only by the target lifecycle belongs to its source.
- **MUST** Test the same principal under two scopes and distinguish revocation of one grant from loss of all eligibility.

- **MUST** Account owns accounts, rosters and group bindings. Relationship supplies pure rules. Access coordinates invitations and current eligibility. Supply current identity and eligibility to the source use case. Leave Project planning rights, Repository grants and Resource transitions with their owners. Verify withdrawal before commit and on replay. [Charter](CONTEXT.md) · [Ports](ports.md)

## Scoped IAM governance

<a id="渠道綁定與交互"></a>
<a id="個人提醒與公告已讀"></a>
<a id="access"></a>
<a id="channel-binding-and-interaction"></a>
<a id="account-changes"></a>
<a id="personal-reminders-and-announcement-read-receipts"></a>
<a id="relationship"></a>

- **MUST** Apply [Access constraints](model.md#agent-constraints-access) to relevant source decisions and consumers regardless of edit location.
- **MUST** Apply [Channel binding and interaction constraints](model.md#agent-constraints-channel-binding-and-interaction) to relevant source decisions and consumers regardless of edit location.
- **MUST** Apply [Account changes constraints](model.md#agent-constraints-account-changes) to relevant source decisions and consumers regardless of edit location.
- **MUST** Apply [Personal reminders and announcement read receipts constraints](model.md#agent-constraints-personal-reminders-and-announcement-read-receipts) to relevant source decisions and consumers regardless of edit location.
- **MUST** Apply [Relationship constraints](model.md#agent-constraints-relationship) to relevant source decisions and consumers regardless of edit location.

## L3 authority review

- **MUST** Apply [Governance](../governance/AGENTS.md) alongside the current charter. Principal and grant decisions remain separate from roster and binding transitions.
- **MUST NOT** Treat a valid login as permission to mutate a resource.
- **SHOULD** Compare owner generation, invitation acceptance and pairing revision independently.
