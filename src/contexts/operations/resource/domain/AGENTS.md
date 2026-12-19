<a id="resource--四類投入"></a>

# Resource · Input decisions

## Classify the input and its use

- **MUST** Use the [resource model](../model.md) to identify the category of input and then the decision about it. Trace demand, availability, commitment, usage and evidence separately within Human, Financial, Information, Intangible and Physical.
- **MUST** Distinguish capacity from remaining availability, allocation from commitment, use from consumption, and evidence of use from approval or settlement. Identify the person, amount, revision, entitlement or item involved and its applicable unit, period and version.
- **MUST NOT** Impose one Activity state machine or a common arithmetic balance on all five categories. Referencing a revision need not consume it. Observing participation cannot by itself establish payable time.
- **SHOULD** Describe the effect of reservation, release, expiry and reversal only where the input supports them.

## Decisions by input category

- **MUST** Admit Human capacity only with a schedulable subject, unit, period, competing demand and release evidence. [Workforce](../../workforce/model.md) decides observed attendance, movement, breaks and corrections. A roster or clock event alone creates no commitment.
- **MUST NOT** Infer a deductible break from an unassigned interval or treat elapsed time, a schedule or a checkout estimate as a determination of working time, overtime or pay.
- **MUST** For Financial, distinguish budget capacity, allocation, expense approval, disbursement and ledger posting. Check amount, unit, applicable generation and original transaction when reversing a posting. Preserve the rate and version used for a reproducible estimate.
- **MUST** For Physical, identify the item or quantity, scope and period that competing claims share. Validate the equipment snapshot and conflicting commitments together. Keep custody transfers distinct from consumption.
- **MUST** For Information, distinguish an asset, immutable revision, reference and publication decision. For Intangible, require a bounded entitlement or inference budget and evidence of reservation, settlement or release. [Channel](../../../communication/channel/model.md) governs conversation sources and confirmation. If a confirmed result becomes a separately governed document, retain its provenance and identify the new asset's revision and disclosure authority.
- **MUST NOT** Promote a candidate, citation, summary or cached answer into an approved fact or let a derived copy bypass source withdrawal.
- **SHOULD** Probe each affected category with a competing or invalidated input. Examples include interleaved movement and breaks, two debits against the last available unit, overlapping equipment reservations, a pinned revision after an edit and a revoked message during summary generation.

## Verify transfers

- **MUST** Name the source fact, destination decision and commitment that survives a handover. Verify that an independent refusal of settlement preserves accepted usage. For a jointly required debit and credit, verify that a rejected credit leaves no debit. Test replay against the same identity, units and versions.
- **MUST NOT** Infer compensation from a points suggestion, file disclosure from custody, or permission to adopt a group message from its collection.

## L4 and L5 acceptance

- **MUST** Name the model that rejects an invalid transition and the facts that must share its commit. Preserve Financial, Human, Information, Intangible and Physical. Separate capacity, consumption, fixed evidence and rights.
- **MUST NOT** Introduce a second decision in a mapper or read model.
- **SHOULD** Test competing reservations, revoked evidence and corrections separately.
