# ADR-0004 — Governance and Collaboration authority cutover

Accepted. Applies to the first five nested contexts of [ADR-0003](0003-strategic-boundaries.md). Retain ADR-0002 transport constraints. Resource stays in place.

## Decision

A change to roster membership or team incarnation has to invalidate stale authority even if no grant changed. Organization owns those facts. IAM computes the effective role from current facts. Repository separately decides whether the requested source transition is legal. Keep the invitation in IAM because redemption can grant repository access as well as membership. Do not mirror invitations in the roster.

Gist changes revision independently of account details. It owns its library, while deletion and publication still check the user in the same transaction. Project plans referenced work. Repository owns execution receipts and source lifecycle. See the [cutover register](../../../src/contexts/responsibility-transfer.md#governance-and-collaboration) for verification.

## Alternatives and consequences

Keeping one IAM writer obscured independent publication rules. Splitting by entity or deploying a service per context would force coordination across a transaction that currently commits once. Keep a modular monolith, separate policies and explicit contracts, and share the transaction handle at composition. New source imports must be recorded in the context map. No collection copy, dual write, credential store or new transport. Reverse the code batch together if the same identifiers, generation checks or receipts cannot be preserved.
