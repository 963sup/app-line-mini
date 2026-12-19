<a id="resource--四類投入"></a>

# Resource · Input decisions

## Classify the input and its use

- **MUST** Use the [resource model](../model.md) to identify the category of input and then the decision about it. Trace demand, availability, commitment, usage and evidence separately within Human, Financial, Information, Intangible and Physical.
- **MUST** Distinguish capacity from remaining availability, allocation from commitment, use from consumption, and evidence of use from approval or settlement. Identify the person, amount, revision, entitlement or item involved and its applicable unit, period and version.
- **MUST NOT** Impose one Activity state machine or a common arithmetic balance on all five categories. Referencing a revision need not consume it. Observing participation cannot by itself establish payable time.
- **SHOULD** Describe the effect of reservation, release, expiry and reversal only where the input supports them.

## Verify transfers

- **MUST** Name the source fact, destination decision and commitment that survives a handover. Verify that an independent refusal of settlement preserves accepted usage. For a jointly required debit and credit, verify that a rejected credit leaves no debit. Test replay against the same identity, units and versions.
- **MUST NOT** Infer compensation from a points suggestion, file disclosure from custody, or permission to adopt a group message from its collection.
