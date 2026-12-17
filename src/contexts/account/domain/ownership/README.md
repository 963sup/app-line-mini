# account / ownership · 直接所有權 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-line-group.ts](../../application/commands/group-binding/manage-line-group.ts)、[manage-sponsors.ts](../../application/commands/sponsors/manage-sponsors.ts)、[manage-teams.ts](../../application/commands/team/manage-teams.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

有效 Owner 判定 （在名冊且直接指派）→ 計入有效 Owner；有效 Owner 判定 （僅有管理角色）→ 不計入；有效 Owner 判定 （嘗試移除最後一位）→ 拒絕，重讀名冊與指派皆不變。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [Owner 判定](../../../relationship/domain/relationship/ownership.ts) · [相關測試](../../../../../tests/integration/ownership.test.ts)

<a id="spec-圖解"></a>

### 圖解

有效 Owner 只取帳戶直接名冊與直接 Owner 指派的交集；集合聯集不授予管理權。

<a id="spec-public-與-private"></a>

### Public 與 Private

企業與組織各自保存可見性，未設定視為 Private。只有名冊內的直接 Owner 可依讀取的帳戶版本切換。並行更新僅一筆成功，衝突後重讀。切換不改變上下層或儲存庫設定。

Public 允許訪客從總覽網址讀取名稱，未命名時顯示識別碼。Private、已撤回及不存在的帳戶對公開查詢一律回傳 `not-found`。名冊、團隊、作業與管理權仍依原授權。見[交易驗收](../../../../../tests/integration/account-visibility.test.ts)與[訪客驗收](../../../../../tests/browser/account-visibility.spec.ts)。

## 施工順序

## 待核對

- [ ] 區分直接 Owner 與推導角色，附操作與測試路徑。
