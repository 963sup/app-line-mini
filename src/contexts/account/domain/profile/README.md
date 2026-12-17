# account / profile · 個人資料 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 責任邊界

個人資料 （業務歸屬）→ account 章程；個人資料 （跨域關係）→ 領域地圖；個人資料 → 操作與驗收；操作與驗收 → 個人資料 來源用例；個人資料 來源用例 → 核對領域模型規則。

[章程](../../CONTEXT.md) · [領域地圖](../../../domain-map.md) · [操作與驗收](../../ports.md) · [領域模型](../../model.md)

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

Profile 摘要的讀者已登入？ （否）→ 不提供私人帳戶或公開 Profile 摘要；Profile 摘要的讀者已登入？ （是）→ 讀取本人？；讀取本人？ （是）→ 可讀私人帳戶摘要；讀取本人？ （否）→ 只可讀公開 Profile 摘要；公開容器 → 另依來源契約。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [can-read-account.ts](../../../relationship/domain/relationship/access-account.ts) · [相關測試](../../tests/application/profile/read-public-profile.test.ts)

## 施工順序

## 待核對

- [ ] 依讀者資格核對可見欄位，附操作與測試路徑。
