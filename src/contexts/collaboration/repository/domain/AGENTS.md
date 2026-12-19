<a id="repository--作業與觀測"></a>

# Repository · Operations and observations

## Work and relationship decisions

- **MUST** Keep the rules for Issue parentage and dependencies under Repository authority. Check the applicable parent limit, direction, graph version and cycle policy for each edge kind. IAM supplies actor eligibility. A change of parent must preserve a valid graph across both endpoints.
- **MUST NOT** Apply parent cardinality to dependency edges by analogy or let a valid grant establish that a proposed edge is legal.
- **SHOULD** Try two individually legal edges that form a cycle together. Recheck the committed graph and version after a conflicting write.

- **MUST** Let the [Repository model](../model.md) determine Issue identity, repository-local numbering, state, and evidence relationships. Verify that two Projects referencing the same Issue share its source state while retaining their own planning fields.

## Publication and adoption

- **MUST** Verify adoption against the selected evidence version and withdrawal against the publication identity. Distinguish a Discussion announcement from an independently versioned announcement by its publisher, revision history and withdrawal effects.
- **MUST NOT** Treat a Discussion closure as withdrawal of another publication or a new revision as approval of changed evidence.
- **SHOULD** Replay adoption after a revision or revocation. Check the original reference and current disclosure separately in detail, feed and inbox.

## Execution and observations

- **MUST** Distinguish operation intent, execution records, accepted observations, and resource use. Use a successful Run with a rejected or unknown source outcome as a counterexample; verify that it cannot establish resource use, financial approval, or Issue completion.
- **MUST** For location and participation observations, check the active [Activity](activity/AGENTS.md) rules and the activation limits for [Action](action/AGENTS.md) and [Geofence](geofence/AGENTS.md).

## L4 and L5 acceptance

- **MUST** Name the model that rejects an invalid transition and the facts that must share its commit. Retain repository visibility, issue graph integrity and immutable source occurrences.
- **MUST NOT** Introduce a second decision in a mapper or read model.
- **SHOULD** Replay a closed issue after the observer loses access.
