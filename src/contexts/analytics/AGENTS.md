# Analytics

- **MUST** Define time windows, sources, deduplication, read eligibility and completeness; verify unreadable items contribute nothing to counts.
- **MUST NOT** Treat missing pages as zero or derived results as source authority.
- **SHOULD** Query bounded readable sources and compute on demand first; measure before considering persistence.
- **SHOULD NOT** Duplicate and retain source details long-term for query convenience.
- **MAY** Create recomputable or invalidatable derived snapshots after demonstrating need through measurement.
- **MUST** Calculate within the actual viewer's scope and coverage; do not activate unresolved metrics or retention schemes until source coverage and policy are established. [Model](model.md) · [Ports](ports.md)
- **MUST** Use published source historical facts and coverage evidence for historical projections; deliver aggregates within current viewer eligibility. Follow activation conditions in the [global resource plan](../../../docs/design/global-resource-views.md#投影與可靠投遞) for backfill, reconstruction and retention.
