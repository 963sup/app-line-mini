# project / repository-link · 儲存庫連結 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 責任邊界

儲存庫連結 （業務歸屬）→ project 章程；儲存庫連結 （跨域關係）→ 領域地圖；儲存庫連結 → 操作與驗收；操作與驗收 → 儲存庫連結 來源用例；儲存庫連結 來源用例 → 核對領域模型規則。

[章程](../../CONTEXT.md) · [領域地圖](../../../domain-map.md) · [操作與驗收](../../ports.md) · [領域模型](../../model.md)

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

建立連結或移轉後重驗 → 庫存在且未封存？；庫存在且未封存？ （是）→ 與 Project 同一 Owner？；與 Project 同一 Owner？ （是）→ 通過；僅改名不影響；庫存在且未封存？ & 與 Project 同一 Owner？ （否）→ 不符合連結條件；既有連結不因判定失敗而自動刪除。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [repository-link.ts](repository-link.ts) · [相關測試](../../tests/integration/repository-link/manage-repository-links.test.ts)

## 施工順序

## 待核對

- [ ] 移轉後重驗同一 Owner 條件，附操作與測試路徑。
