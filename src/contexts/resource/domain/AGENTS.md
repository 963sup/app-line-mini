<a id="resource--四類投入"></a>

# Resource · Five categories of inputs

- **MUST** Use the [resource model](../model.md) to identify the decision owner for requirements, commitments, use, and evidence individually. Pass only named facts across categories, preserving each category's identity, units, versions, and state semantics.
- **MUST** Verify cross-category transfers where the upstream fact is established but the downstream decision is rejected. An independent review failure preserves the original fact, whereas a joint commit failure must leave no partial result. Do not use a shared Activity state machine to decide outcomes for all five resource categories.
