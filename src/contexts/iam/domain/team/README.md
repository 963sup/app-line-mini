# iam / team · 團隊治理 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

結構轉移見[Team](../relationship/team.ts)，跨治理根連結見[Affiliation](../relationship/affiliation.ts)。直接引用見[commands/team/manage-teams.ts](../../application/commands/team/manage-teams.ts)、[ports/in/team/manage-teams.ts](../../application/ports/in/team/manage-teams.ts)、[ports/out/team/manage-teams.ts](../../application/ports/out/team/manage-teams.ts)。

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

移除團隊連結後重查有效資格。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

父團隊 → 子團隊 → 孫團隊；孫團隊 （嘗試成為 父團隊 的父團隊）→ 拒絕成環；子團隊 （解除父團隊後重查資格）→ 仍保留 B 與直接成員；子團隊 （企業團隊連結）→ 另按歸附判定；父子關係無法替代。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [parent-team.ts](../relationship/hierarchy.ts) · [相關測試](../../../../../tests/integration/team-membership.test.ts)

### 團隊名稱與可見性

- 新團隊以名稱去除頭尾空白、連續空格換成連字號後，依 [Core 名稱契約](../../../../core/README.md) 嘗試在同一交易取得代稱。格式不適用或名稱已保留時繼續使用穩定 ID。既有代稱由 Owner 獨立維護。
- `account.team.setVisibility` 要求所屬帳戶有效的直接 Owner 及當前版本。未設定沿用 Secret。Visible 額外向所屬帳戶成員列出名稱，不提供名冊、可選 Team ID 或跨帳戶連結。Secret 移除這項展示。團隊成員及管理者的既有資格仍由各來源判定。
- [目錄](../../application/queries/directory/list-my-accounts.ts)分開回傳 `listedNames` 和可進入的 `teams`。只有後者可供切換。[驗收](../../tests/application/team/manage-teams.test.ts)

## 施工順序

## 待核對

- [ ] 移除團隊連結後重查有效資格，附操作與測試路徑。
