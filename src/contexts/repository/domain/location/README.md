# repository / location · 地點定位 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

## 位置解析 · README

從[location.ts](location.ts) 的 sitePoint 與 distanceInKm 開始。

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[read-location.ts](../../application/queries/location/read-location.ts)。

### 位置解析 · ARCHITECTURE

交易讀取庫設定 → 依地址規則由 sitePoint 解析；依地址規則由 sitePoint 解析 → 算出公里距離；算出公里距離 （只乘 1000 一次）→ 以公尺送入 Geofence。

[地址規則](address.ts) · [位置函式](location.ts)

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

- addressCenter 為 null 或未定義？ （是）→ 解析舊 address；addressCenter 為 null 或未定義？ （否）→ 只解析指定中心；空字串亦不回退；解析舊 address & 只解析指定中心；空字串亦不回退 → 來源座標有效？。
- 來源座標有效？ （否）→ 座標與距離缺值，不以零代替；來源座標有效？ （是）→ 取得經緯度；取得經緯度 （有有效觀測點）→ 計算距離；相同點為零公里。
- 取得經緯度 （缺有效觀測點）→ 距離缺值。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [location.ts](location.ts) · [相關測試](../../tests/integration/location/location.test.ts)

<a id="plan"></a>

## 施工順序

### 位置解析 · PLAN

固定舊格式及中心優先案例 → 核對距離換算的所有呼叫端；核對距離換算的所有呼叫端 → 對照圍欄邊界。

## 待核對

- [ ] 地址缺少座標時核對距離結果，附操作與測試路徑。

### 位置解析 · TODO

- [ ] 比較缺中心、空字串、同座標及舊地址格式，確認未改動歷史證據。
