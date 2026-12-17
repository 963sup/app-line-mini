# Repository / geofence · README

## 圍欄政策（候選） · README

設定半徑？ （否）→ 呼叫端略過判定；設定半徑？ （是）→ 上游驗證半徑、距離、精度；上游驗證半徑、距離、精度 → 三者均以公尺傳入。

從[現行 checkGeofence](../../../resource/domain/human/check-geofence.ts) 開始。依序讀 [邊界](#architecture)、[驗收](#spec)、[施工](#plan) 與 [待辦](#todo)。

<a id="architecture"></a>

## 架構與責任

### 圍欄政策（候選） · ARCHITECTURE

現行交易 → 收據與封存檢查；收據與封存檢查 → 呼叫圍籬政策；呼叫圍籬政策 -. 若核定拆分 .-> 本模組持有純函式；本模組持有純函式 → 維持公開匯出與交易順序。

[交易](../../../../infrastructure/persistence/repository/firestore/activity.server.ts)

<a id="spec"></a>

## 驗收規格

<a id="spec-圍欄政策候選--spec"></a>

### 圍欄政策（候選） · SPEC

現行判定由 [Human](../../../resource/domain/human/check-geofence.ts) 執行。候選介面依判定提示：缺定位提示補定位，跨界或外切提示提高精度，完全在外提示返回範圍。誤差區間完全位於半徑內或從內側相切時通過圍籬，繼續核對活動配對。

- 有設定半徑嗎 （否，交易略過圍籬）→ 繼續配對判定；有設定半徑嗎 （是）→ 有距離嗎；有距離嗎 （否）→ location-required。
- 有距離嗎 （是）→ d - a > r；d - a > r （是）→ outside-geofence；d - a > r （否）→ d + a > r。
- d + a > r （是）→ location-inaccurate；d + a > r （否）→ 繼續配對判定。

#### checkGeofence 的半徑 100 公尺案例

獨立模型以可能距離區間和允許區間的包含、相交及分離分類。誤差 5 公尺時，95 與 105 公尺分別是內切與外切。測試涵蓋相切點、兩側與零誤差，並以「相切即超界」的錯誤判定校準。

- 定位誤差 a （5 公尺）→ 距離 d；定位誤差 a （0 公尺）→ 距離 d；距離 d （缺值）→ location-required。
- 距離 d （94 或 95）→ undefined，仍須核對配對資格；距離 d （96 或 105）→ location-inaccurate；距離 d （106）→ outside-geofence。
- 距離 d （100）→ undefined，仍須核對配對資格；距離 d （101）→ outside-geofence。

<a id="plan"></a>

## 施工順序

### 圍欄政策（候選） · PLAN

以下為原提案。現行判定已由 Human 負責，保留此圖供追溯。

核定拆分？ （否）→ 維持現況；核定拆分？ （是）→ 記錄舊函式基線；記錄舊函式基線 → 移至本目錄 check-geofence.ts，保留單一政策；移至本目錄 check-geofence.ts，保留單一政策 → 更新匯出、呼叫端與文件連結；更新匯出、呼叫端與文件連結 → 比較新舊錯誤碼。

[現行函式](../../../resource/domain/human/check-geofence.ts)

<a id="todo"></a>

## 待核對

### 圍欄政策（候選） · TODO

- [ ] 若核定拆分，以既有邊界案例回歸，另核對未設定半徑與公里換算的交易接線。
