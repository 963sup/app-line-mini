# ADR-0005 · Operational, engagement and communication decisions

Accepted for source ownership. The inference-limit assignment was superseded in Phase 4 by [ADR-0011](0011-resource-boundaries.md); other decisions remain. Extends ADR-0003 and ADR-0004. See the [handover register](../../../src/contexts/responsibility-transfer.md#operations-and-communication).

Grouping by the account screen or Firestore document combined independent rejection rules. Splitting storage per rule would break atomic pairing, invitation and source-event writes. Keep one application transaction for each existing joint effect. Expose minimal facts through contracts and leave the existing transport names intact.

All active contexts are nested. Resolve physical roots from strategy.json and require a domain. Payroll is planned and Sponsorship is a candidate. Their absence must not create a flat fallback. Social handles sponsor listings. Recognition handles completed-event awards. Do not infer financial or contractual facts.

The lookup adapter owns sparse embeddings, index format, provider model identity and vector version matching. Channel decides evidence admissibility, source expiration and withdrawal. Resource owns the authorized inference limit. Notification owns subscriber state. Provider retries and queue leases confer no business authority.

A cutover requires contract parity, single root stewardship, rejection and replay evidence, and unchanged mutation floors. Keep past ADRs as historical records.
