# Shared source invariants

The [Unified Resource Governance Contract](domain-map.md#統一治理模型) remains the common authority for RG-01–RG-08. The following existing source-event and consumer commitments apply across Contexts; source charters and models define their specific facts and transitions. This document introduces no new laws or capabilities.

## Source facts and independent consumers

- **MUST** Stage immutable facts only for accepted business occurrences. Commit the transition, immutable event and required pending deliveries atomically. Schedule delivery only for named independent reactions. Preserve history even when no delivery is needed. Consumer failure cannot revoke the source fact.
- **MUST** Commit consumer effects and acknowledgment together; preserve stable event identity, current source eligibility and replay.
