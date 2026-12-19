<a id="adr-0001-四域所有權與共同交易"></a>

# ADR-0001 Four-context ownership and shared transactions

Accepted, ratified on 2026-12-18. Applies to the four domains in the [Domain Map](../../../src/contexts/domain-map.md). The Order tutorial example has its own YAML selection.

<a id="背景"></a>

## Context

Multiple boundaries previously interpreted the same roster. Treating channels or public paths as data owners causes inconsistent decisions during access revocation and redelivery.

<a id="決策"></a>

## Decision

IAM includes Account, Relationship and Access. Repository includes Content. Preserve independent aggregate versions, public IDs and data keys. Project inclusion and Resource contributions remain independent. Group bindings belong to IAM; channels obtain evidence, and each source determines operation eligibility. Consumers declare capabilities; Bootstrap only wires them. The [transaction scope](../../development/architecture.md#共同交易) is limited to a single attempt.

<a id="替代方案"></a>

## Alternatives

Retaining seven domains would perpetuate cross-domain roster coordination. Centralizing it in a generic Bridge would mix channel, authorization and source lifecycle responsibilities. With four domains, internal module boundaries and independent tests remain necessary.

<a id="影響與驗證"></a>

## Consequences and verification

[ADR-0002](0002-line-operation-authority.md) clarifies the scope of Content and the decision owners behind published LINE operations.

Check contracts, collection ownership, revocation, retries and rollback against the [migration plan](../../development/refactoring.md). Reevaluate the boundaries and record a superseding decision when independent lifecycles, different governance authorities or deployment needs that prevent joint commits arise.
