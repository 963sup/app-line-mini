# repository / contribution · 貢獻統計 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 責任邊界

貢獻統計 （業務歸屬）→ repository 章程；貢獻統計 （跨域關係）→ 領域地圖；貢獻統計 → 操作與驗收；操作與驗收 → 貢獻統計 來源用例；貢獻統計 來源用例 → 核對領域模型規則。

[章程](../../CONTEXT.md) · [領域地圖](../../../domain-map.md) · [操作與驗收](../../ports.md) · [領域模型](../../model.md)

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同一建立者跨庫建立 Issue，依伺服器建立時間歸屬，關閉日期不影響 → 有建立時間與建立者？；有建立時間與建立者？ （否）→ 排除；關閉時間不替代；有建立時間與建立者？ （是，已結束年度）→ 納入 UTC 年初，排除次年年初及以後；有建立時間與建立者？ （是，當年度）→ 自 UTC 年初起，截止次日零時與次年年初的較早者，截止點不含。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [contributions.server.ts](../../../../infrastructure/persistence/repository/firestore/contributions.server.ts) · [相關測試](../../tests/integration/contribution/read-contributions.test.ts)

## 施工順序

## 待核對

- [ ] 依來源紀錄重算同一期間的貢獻，附操作與測試路徑。
