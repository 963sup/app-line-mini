/*
# 組織地圖可見範圍

## Purpose

防止受限地點透過地圖、距離或群聚數量洩漏。

```ts
organizationMapRow('org', member, access, archivedRow) // → no location disclosure
organizationMapRow('org', member, readerAccess, row) // → no manager-only additional locations
```

## Scope

以同一交易取得的成員、角色與儲存庫事實建立地圖列。

## Laws

### ORG-MAP-01

目前的同組織成員必須有完整讀權才能看未封存的地點。附加地點只向維護者提供。

## Authority

Repository 的目錄揭露規則及組織地圖契約。

## Invariants

拒絕時不產生資料列。通過時只回傳顯示與測距需要的欄位。

## State Transitions

移轉、封存、降權或退出後重新投影。

## Edge Cases

只有摘要權、缺少地址、無圍欄和舊版座標地址。

## Counterexamples

只有直接讀權的外部協作者不能據此取得組織地圖。

## Known Limitations

不驗證外部地圖圖磚與裝置繪圖。

## Unresolved Design Decisions

暫不提供跨組織位置聚合。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { organizationMapRow } from '../../../src/contexts/collaboration/domain/repository-location-organization-map.service.ts'

const id = 'ORG-MAP-01'
const site = { address: 'East', addressCenter: '24,120' }
const histories = Array.from({ length: 256 }, (_, mask) => ({
  member: Boolean(mask & 1),
  same: Boolean(mask & 2),
  canRead: Boolean(mask & 4),
  summaryOnly: Boolean(mask & 8),
  archived: Boolean(mask & 16),
  address: Boolean(mask & 32),
  maintainRole: Boolean(mask & 64),
  details: Boolean(mask & 128),
}))
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Only eligible members see mapped sites.',
    authority: 'Repository directory disclosure',
    limits: 'Current snapshot',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-location-organization-map.service.ts#organizationMapRow',
  ],
  histories,
  label: (s) => JSON.stringify(s),
  model: (s) => {
    const eligible = s.member && s.same && s.canRead && !s.summaryOnly && !s.archived && s.address
    if (!eligible) return null
    const primary = { name: 'A', address: '25,121' }
    if (!s.details) return primary
    return {
      ...primary,
      addressCenter: '25,121',
      addressRadiusMeters: 50,
      ...(s.maintainRole ? { additionalSites: [site] } : {}),
    }
  },
  driver(s, observe) {
    const row = {
      ownerId: s.same ? 'org' : 'other',
      archived: s.archived,
      name: 'A',
      address: s.address ? '25,121' : undefined,
      privateValue: 'hidden',
      ...(s.details
        ? { addressCenter: '25,121', addressRadiusMeters: 50, additionalSites: [site] }
        : {}),
    }
    observe('row', organizationMapRow('org', s.member, s, row) ?? null)
  },
  check: (_, trace, expected) =>
    differs('row', id, trace, [{ checkpoint: 'row', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'unexpected disclosure',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'row', value: site }],
    },
  ],
})
