# account / user · 使用者帳戶 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[list-my-accounts.ts](../../application/ports/out/directory/list-my-accounts.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

個人帳戶識別 （兩人顯示名稱相同）→ 依各自 UID 識別；個人帳戶識別 （更改顯示名稱）→ 原 User ID 不變；個人帳戶識別 （平台唯一名稱）→ 由 Username 管理。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [user.ts](user.ts) · [帳戶投影](../../application/queries/directory/list-my-accounts.ts) · [相關測試](../../tests/application/directory/list-my-accounts.test.ts)

<a id="spec-圖解"></a>

### 圖解

欄位僅表達概念關係，儲存格式依來源模型。

User：+String uid、+String displayName；Username：+String name；Username → User : 解析至穩定身分。

## 施工順序

## 待核對

- [ ] 區分帳戶識別與可變名稱，附操作與測試路徑。
