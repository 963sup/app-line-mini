<a id="resource--四類投入"></a>

# Resource domain alignment

## GR-00 — Correct misalignment from first principles

- **MUST** Start with the business outcome, the facts that establish it, who can decide it, its lifecycle and the invariants that must survive change. When classification, granularity, meaning or ownership diverges, derive the boundary again from those answers. Identify the first incorrect decision and correct it at its source.
- **MUST** Check affected siblings, parents and consumers for the same cause. Preserve valid commitments during correction and verify any handover of authority.
- **MUST NOT** Treat existing code, directory layout, migration cost or precedent as proof of ownership. Do not hide a conflict behind a special case, duplicate model, wrapper or permanent compatibility layer.
- **SHOULD** Choose the simplest correction that removes the cause and can be verified independently.

## Classification and scope

Use the [resource model](../model.md) to trace the business responsibility through five levels of description. The bounded context defines meaning and authority. A domain module identifies the resource category. A capability names a business outcome. A domain model expresses the concepts and behavior needed for that outcome. Tactical building blocks implement the model and protect its rules. These distinctions describe responsibilities and do not prescribe directory depth.

- **GR-01** **MUST** State one classification question for each sibling group. Every member must answer that question.
- **GR-02** **MUST NOT** List a category, a capability, its model and an internal component as peers.
- **GR-03** **MUST** Trace each concept to its capability, module and context even when a single implementation covers several roles.
- **GR-04** **MUST** Name one authoritative owner for each business fact and invariant. Determine ownership separately for demand, availability, commitment, usage and evidence.
- **GR-05** **MUST** Distinguish what each peer decides from what it observes. Resolve overlapping decision rights before extending either peer.
- **GR-06** **MUST** Account for every in-scope responsibility. **SHOULD** Describe exclusions by naming the responsible neighbor.

## Granularity

- **GR-07** **MUST** Give each capability one cohesive business purpose and a recognizable outcome.
- **GR-08** **MUST** Identify the business meaning that warrants a distinct model. **MUST NOT** Promote a field, status or technical operation solely because it has a name.
- **GR-09** **SHOULD** Keep rules that change for the same business reason together. Separate decisions that can evolve independently when their invariants permit it.
- **GR-10** **MUST** Compare identity, creation, transitions, termination and history before drawing boundaries. **SHOULD** Evaluate independent lifecycles separately. A storage record alone cannot justify an aggregate.
- **GR-11** **MUST** Derive aggregate boundaries from required consistency. Preserve atomic invariants across any split. **MUST NOT** Merge independent lifecycles solely because one workflow uses both.
- **GR-12** **MUST** Test both directions. For a split, identify the independent decision gained. For a merge, identify the shared rule and demonstrate which responsibilities remain distinguishable. **SHOULD** Prefer the smallest model that preserves the complete meaning.
- **GR-13** **MUST NOT** Infer granularity from line counts, file counts, tables, collections, endpoints, screens or framework constraints.

## Language and independent dimensions

- **GR-14** **MUST** Use the same business term across the model, contracts, documentation and behavioral examples within its context.
- **GR-15** **MUST** Qualify a term when its meaning changes across boundaries.
- **GR-16** **MUST** Consolidate synonyms or document the business distinction that requires both names.
- **GR-17** **SHOULD** Name a capability by the outcome a domain practitioner recognizes and a model by the concept it represents.
- **GR-18** **MUST** Separate independently varying kinds, roles, states, periods, eligibility, actions, policies and results. **MUST NOT** Encode coexisting facts as mutually exclusive alternatives or enumerate their combinations as new types.
- **GR-19** **MUST NOT** Classify business concepts by SDK, cache, transport, storage or delivery platform.

## Facts, decisions and results

- **GR-20** **MUST** Distinguish observations from the policies that interpret them. Preserve the original evidence when interpretation changes.
- **GR-21** **MUST** Distinguish policy definition, application and result. Retain the applicable version and decision inputs when historical reproduction is required.
- **GR-22** **MUST** Route every mutation through the authoritative invariant decision, including retries and alternate entry points.
- **GR-23** **MUST** Exchange only named facts across categories, preserving identity, units, versions, state meaning and source eligibility. **MUST NOT** Mutate private state, copy authoritative rules or impose one Activity state machine on all five categories.
- **GR-24** **MUST** Identify derived values, projections and historical snapshots. Define the source, validity and refresh or retention policy for each persisted result.
- **GR-25** **MUST** Demonstrate shared meaning, invariants, operations and compatible evolution before sharing a model. Similar fields alone are insufficient. **SHOULD** Share at the narrowest applicable scope.

## Structure and model definitions

- **GR-26** **MUST** Make the owner and capability of each implementation traceable from its placement or documented mapping.
- **GR-27** **SHOULD** Apply consistent naming, contract and verification conventions to comparable capabilities. Explain differences through business needs.
- **GR-28** **MUST** Make purpose, owner, scope, exclusions, facts, behavior, invariants and dependencies discoverable in the owning definitions. Include legal transitions for stateful models. **SHOULD** Reuse authoritative definitions and executable examples.
- **GR-29** **MUST NOT** Use generic containers such as `misc`, `common`, `utils`, `helpers` or `shared` to avoid assigning ownership.
- **GR-30** **MUST NOT** Manufacture empty layers, wrappers, equal model counts or matching directory depths for visual symmetry.

## Review and acceptance

- **GR-31** **MUST** Compare affected peers horizontally. Check that the same classification question and split or merge criteria apply to each.
- **GR-32** **MUST** Trace each affected child vertically to the parent outcome. Resolve missing, misplaced or out-of-scope decisions.
- **GR-33** **MUST** Check terms against definitions, examples, contracts and observable behavior for ambiguity and drift.
- **GR-34** **MUST** Trace each fact, transition and invariant to its deciding owner. Verify any transfer with the previous and new owner identified.
- **GR-35** **MUST** Verify cross-category rejection in both consistency modes. An independent downstream refusal preserves the established upstream fact. A failed joint commit leaves no partial result. For behavioral changes, exercise applicable Oracle checks against real entry points with reproducible inputs and independent expectations. **SHOULD** Include boundary cases, illegal transitions, denied access, replay and historical policy versions where relevant.
- **GR-36** **MUST** Apply GR-31 through GR-35 before adding, changing, splitting, merging, moving, renaming or removing a model. For an addition, explain why the existing owner cannot express the distinct concept. **MUST NOT** Extend a known misclassification.
- **GR-37** **MUST** Apply GR-00 to every mismatch. Correct the cause within scope and align affected definitions, contracts, implementation and verification. For work outside authorization, record the cause, impact, owner, target and migration path. **MUST NOT** Report unresolved alignment as complete.

- **MUST** Provide completion evidence of consistent peer and parent classification, justified granularity, unambiguous terms, complete ownership, protected invariants and verified boundary behavior. Identify any outstanding gaps separately.
