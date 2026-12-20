# Contexts · 未結架構缺口

只追蹤尚未驗收的缺口。結案時保留可追溯的驗證紀錄，移除已完成項目。

目前無未結項目。新增缺口時列出識別、優先級、責任來源、影響、目標及可重現的驗收條件。

群組權責變更的驗收依據見 [REG-01](responsibility-transfer.md)、[集合對照](../../docs/design/line/group/boundaries.md#root-collections-and-handover-conditions) 與[互動結果](../../docs/design/line/group/interaction.md#interaction-outcomes)。

多地點及組織地圖的驗收證據見 [SITE-FENCE-01](../../docs/oracles/workforce/geofence.md) 與 [ORG-MAP-01](../../docs/oracles/repository/organization-map.md)。

## Open migration gates

- Reconcile the retained protocol aliases and incomplete Operation evidence before moving writers.
- Rehearse roster and grant changes under simultaneous revocation. Record receipt scope and rollback checkpoint.
- Check the seven persistence mismatches and archived contract history in [transfer proposals](responsibility-transfer.md).

## Platform acceptance

Extend the [session scenario](../../tests/e2e/e2e-preference.spec.ts) with separate evidence for device fallback, account switching during an in-flight request and public profile redaction. Apply [candidate gates](../../docs/architecture/adr/0007-platform.md) before opening another context.
