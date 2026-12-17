# repository / activity · 簽到簽退 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

## 活動事實與配對 · README

從[checkInOutDecision](../../../resource/domain/human/participation.ts) 與 [資格判定](../../../resource/domain/human/check-in-access.ts) 開始。

從上到下可查閱資格、圍籬、場次配對、收據與群組命令。這是檔案導覽，執行順序見[操作意圖](../action/README.md#spec-現行寫入時序)。

檔案結構以 [Resource/Human 現行來源](../../../resource/domain/human/) 為準；Repository Activity 保留作業意圖與結果映射。

簽退被拒時可依場次、意圖及定位排查。定位分支只適用於啟用圍籬的儲存庫。

簽退拒絕排查：無有效簽到或其他庫仍有場次；指定場次不符或群組命令過早；啟用圍籬時，另查缺少位置、精度不足或超出圍籬。

<a id="architecture"></a>

## 架構與責任

### 責任邊界

Repository 保留 Activity 公開入口與紀錄，參與命令及查詢由 [Human](../../../resource/ports.md#human-參與配對) 執行。業務邊界見[章程](../../CONTEXT.md)，跨域關係見[領域地圖](../../../domain-map.md)。

從[操作與驗收](../../ports.md)追到來源用例，再查[領域模型](../../model.md)的規則。

### 追查呼叫端

直接引用見[group-check-in.ts](../../../resource/application/commands/human/group-check-in.ts)。

### 活動事實與配對 · ARCHITECTURE

邏輯實體圖，欄位為領域投影，非 SQL 建表規格。USER 與 REPOSITORY 代表外部識別，LOCATION_EVIDENCE 以兩個可空快照內嵌。指標參照庫、Owner、世代與場次，唯一鍵為使用者。

- USER  1 對 0..n  SESSION : records；REPOSITORY  1 對 0..n  SESSION : owns；USER  1 對 0..1  ACTIVE_CHECK_IN : holds。
- SESSION  1 對 0..1  ACTIVE_CHECK_IN : referenced_by；SESSION  1 對 0..1  LOCATION_EVIDENCE : checkInLocation；SESSION  1 對 0..1  LOCATION_EVIDENCE : checkOutLocation。
- SESSION：string id、string subject、number checkedInAt、number checkedOutAt、number ownerGeneration；ACTIVE_CHECK_IN：string userId PK、string ownerId、string repositoryId、string sessionId、number ownerGeneration；LOCATION_EVIDENCE：number latitude、number longitude、number accuracy、number capturedAt。

[交易](../../../../infrastructure/persistence/repository/firestore/activity.server.ts) 同時建立或更新場次、設定或刪除指標、建立收據與事件及必要待送工作。不可將座標放入 [公開事件](../../../resource/contracts/activity.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

本人活動保存成立時間、定位證據及歷史場次，全域最多一個可配對簽到。適用對象與交付階段見章程。

[操作與資格](../../ports.md) · [判定依據](../../model.md) · [共用流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

從未簽到且沒有有效配對場次時，新的簽退請求回傳 `conflict`，無場次或成功事實寫入。

成功簽退後，以同一 `requestId` 重送。交易先確認當前資格與指定的預期世代，再對帳。封存只阻止新寫入。

- 收據與目前 Owner 世代相同？ （否）→ conflict，保留原收據；收據與目前 Owner 世代相同？ （是）→ 收據有指紋？；收據有指紋？ （有）→ 請求指紋相同？。
- 收據有指紋？ （無）→ action 與 requestedSession 都相同？；請求指紋相同？ （是）→ ok，不重複提交；action 與 requestedSession 都相同？ （是）→ ok，不重複提交。
- 請求指紋相同？ （否）→ conflict，保留原收據；action 與 requestedSession 都相同？ （否）→ conflict，保留原收據。

指紋涵蓋動作、指定場次、群組請求時間與定位。歷史收據缺少世代時按 0 比對，不補造指紋。改用新請求簽退時，若已無有效場次，配對判定回傳 `conflict`，不能再次結束原場次。

[交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [check-in-receipt.ts](../../../resource/domain/human/check-in-receipt.ts) · [相關測試](../../../../../tests/integration/activity.test.ts)

<a id="spec-活動事實與配對--spec"></a>

### 活動事實與配對 · SPEC

[`checkInOutDecision`](../../../resource/domain/human/participation.ts) 輸入中，`null` 表示無有效來源，`undefined` 表示指標損壞。

- 交易解析的有效場次 （指標損壞）→ conflict；交易解析的有效場次 （無）→ 新操作；新操作 （簽到）→ 允許簽到。
- 新操作 （簽退）→ conflict；交易解析的有效場次 （其他庫）→ conflict；交易解析的有效場次 （本庫）→ 新操作。
- 新操作 （重複簽到）→ conflict；新操作 （MINI App 簽退）→ 指定場次相符？；新操作 （群組簽退）→ 請求時間不早於簽到？。
- 指定場次相符？ （否）→ conflict；請求時間不早於簽到？ （否）→ conflict；指定場次相符？ （是）→ 簽退時間取現在與簽到時間較晚者。
- 請求時間不早於簽到？ （是）→ 簽退時間取現在與簽到時間較晚者。

以 [整合案例](../../../../../tests/integration/activity.test.ts) 驗證交易競爭。

- 註（同一使用者,工地 B）：兩庫可操作、圍籬通過且世代不變
- 同一使用者 → 工地 A：簽到
- 工地 A → 同一使用者：建立場次 a
- 同一使用者 → 工地 B：直接簽到
- 工地 B → 同一使用者：conflict，a 仍有效，不補簽退
- 同一使用者 → 工地 A：指定 a 簽退
- 工地 A → 同一使用者：關閉 a
- 同一使用者 → 工地 B：以新請求簽到
- 工地 B → 同一使用者：建立場次 b

<a id="spec-現行場次生命週期"></a>

### 現行場次生命週期

舊場次即使未結束，也可能因 Owner 世代更換失去配對資格。

初始 → Paired : CheckedIn；Paired → Closed : CheckedOut；Paired → Historical : Owner 世代變更；Closed → 終止；Historical → 終止。

### 移動與休息（候選）

下圖為未採用的歷史方案。現行 [Human 規格](../../../resource/README.md#spec-第一版操作政策)允許重疊，簽退不依賴區間狀態。

候選方案假設移動與休息在有效場次內互斥，回到 Ready 才能簽退。須經裁決才可套用。

初始 → Ready : CheckedIn；Ready → Traveling : TravelStarted；Traveling → Ready : TravelEnded；Ready → Resting : BreakStarted；Resting → Ready : BreakEnded；Ready → 終止 : CheckedOut。

若允許重疊，改以兩個獨立區間建模並驗證交錯結束。拒絕與相同重送不新增轉移。

<a id="plan"></a>

## 施工順序

核對未簽到即簽退的處理。

### 活動事實與配對 · PLAN

驗證 participation.ts、check-in-receipt.ts 與交易接線 → 跨 Owner 同時簽到；驗證 participation.ts、check-in-receipt.ts 與交易接線 → 晚到簽退；驗證 participation.ts、check-in-receipt.ts 與交易接線 → 移轉及撤權；新增活動之前 → 定義起迄配對鍵、時間規則與事件版本。

## 待核對

- [ ] 核對未簽到即簽退的處理，附操作與測試路徑。

### 活動事實與配對 · TODO

- [ ] 確認未配對舊紀錄未被改寫、同一使用者最多一筆有效指標、公開事件無座標。
