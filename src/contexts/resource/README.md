# Resource · 營運資源

## 路徑責任總覽

按需求、可用、承諾、使用與證據分開判定；候選能力不視為已啟用。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Resource · 營運投入"]
    Root --> N1["Human · 人力參與"]
    Root --> N2["Financial · 預算、撥配、支出、核銷、Points 帳本"]
    Root --> N3["Physical · 實體資源"]
    Root --> N4["Information · 檔案、版次、知識、擷取與引用用例"]
```

已提供 [Human 作業參與用例](domain/human/model.md)，[Physical 清冊](domain/physical/model.md#物品與異動)已有內部交易骨架，[設備預約](domain/physical/model.md#排他預約判定)仍為候選。[Information](ports.md#資訊來源)已接入 Content.File 清冊及 Issue 證據寫入。[Financial](ports.md#財務純契約)統一預算、撥配、支出、核銷及收據模型與具名用例；Information 統一檔案、版次、擷取與知識狀態轉移及用例。Finance 與 Points 的契約、模型、用例及集合所有權已歸 Resource，既有 Operation ID、集合名稱、資料路徑及交易接線維持相容。從[章程](CONTEXT.md)確認四類資源與來源邊界，再查[詞彙](language.md)、[模型](model.md)及[契約與驗收](ports.md)。

| 要回答的問題                       | 文件                                       |
| ---------------------------------- | ------------------------------------------ |
| 誰需要哪些能力，已交付到哪裡？     | [PRD · 產品需求](PRD.md)                   |
| 誰調用誰，交易與資料由誰負責？     | [ARCHITECTURE · 架構與邊界](#architecture) |
| 為何分開建模，如何識別與保存資料？ | [DESIGN · 領域與資料設計](DESIGN.md)       |
| 輸入、結果、失敗與驗收條件為何？   | [SPEC · 行為規格](#spec)                   |

<a id="architecture"></a>

## 架構與責任

### 目標協作

下圖表示業務責任。虛線是尚未接線的能力，實線是現行協作。治理層級不決定程式碼依賴方向。

- Enterprise -.治理政策.-> Resource；Organization -.配置需求.-> Resource；Repository -.設備、額度需求.-> Resource。
- Financial 財務包含預算、意圖、核銷與獨立 Points 帳本；Information 資訊 （授權摘要、指定版次）→ 作業引用。
- Information 資訊 （清冊）→ File 清單；Information 資訊 （核對固定引用）→ Repository.Issue；Repository → Repository.Action。
- Repository.Action （參與意圖）→ Human 人力；Human 人力 （已授權紀錄）→ Repository.Activity；LINE 群組 （已驗證互動）→ Human 人力。
- Physical 實體。

每類資源依自己的[模型](model.md)判定可用性與承諾。企業或組織若有獨立用例，可依治理作用域呼叫具名能力。現行 Human 簽到仍以指定儲存庫為作業範圍。

<a id="architecture-現行結構"></a>

### 現行結構

| 修改目的               | 來源與責任                                                                                                                                                                                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 保持既有客戶端相容     | [Repository Activity](../repository/contracts/operations/activity/repository-activity.contract.ts)保留操作 ID，使用 [Resource Schema](contracts/participation-schemas.ts)                                                                                |
| 接入可信身分及來源權限 | Bootstrap 組合 [MINI App](../../bootstrap/operations/repository/activity.server.ts) 與 [LINE](../../bootstrap/operations/line-messaging/line-group-interaction.server.ts)。Account 提供身分與群組綁定，Repository 提供當前庫權限、歸屬及設定             |
| 判定規則               | [Human Domain](domain/human/)處理參與資格、有效場次、圍籬及意圖比對。判定不依賴 Firestore                                                                                                                                                                |
| 協調命令與查詢         | [Human 參與操作](application/commands/human/operate-participation.ts)區分快照與寫入，每次嘗試透過[讀寫介面](application/ports/out/human/participation.ts)重驗授權。提交後才派送新事件                                                                    |
| 保存及發布             | [Activity Adapter](../../infrastructure/persistence/repository/firestore/activity.server.ts)映射既有集合，透過 Repository Event Bus 提交活動事件。[群組收據](../../infrastructure/persistence/repository/firestore/group-check-in.server.ts)保存互動結果 |

### 交易與事件

- MINI App 或群組入口 → 原交易：已驗證的操作
- 原交易 → 來源與儲存介面：核對目前身分、目標與權限
- 適用時：授權通過
  - 原交易 → Human：參與意圖與授權快照
  - Human → 來源與儲存介面：依序查收據及必要的來源事實
  - 若：新操作成立
    - Human → 來源與儲存介面：暫存場次、指標、收據、事件與必要待送工作
  - 否則：重送或拒絕
    - Human → 原交易：既有結果或拒絕原因
- 適用時：首次處理的群組互動
  - 原交易 → 來源與儲存介面：記錄互動結果及暫存回覆
- 原交易 → 來源與儲存介面：原子提交
- 原交易 → MINI App 或群組入口：已提交結果

交易例外使整筆寫入回滾。獨立消費者在提交後處理，投遞失敗依既有事件機制重試。Finance 使用符合條件的簽退觀測，財務裁決留在[消費端](application/event-handlers/financial/receive-checkout.ts)。

### 資料權威

[Resource 集合清冊](firestore-collections.json)登記了移動、休息、補卡及請假的 humanParticipation。新操作由 [Repository.Action](../../bootstrap/operations/repository/actions/human-action.server.ts)與 Activity 共用[來源授權](application/queries/human/eligible-participation.ts)，在同一交易內重驗資格。[人力用例](application/commands/human/manage-human.ts)協調讀寫，請假與補卡共用[審核及撤回規則](domain/human/request-review.ts)。Human 決定參與轉移，全域 activeCheckIns 指標由 Resource 持有；既有 Activity 的觀測資料與事件仍沿用 [Repository 清冊](../repository/firestore-collections.json)及原交易。此分工不授予其他 Context 直接讀寫集合的權限。識別、世代與歷史保留見[資料設計](DESIGN.md#現行參與資料)。

<a id="spec"></a>

## 驗收規格

<a id="spec-現行操作"></a>

### 現行操作

以下以 `repository.activity.` 為共同前綴。欄位型別與格式以[公開操作](../repository/contracts/operations/activity/repository-activity.contract.ts)及[輸入輸出驗證](contracts/participation-schemas.ts)為準。本人由可信身分取得，操作範圍包含 `ownerId` 與 `repositoryId`。

| 操作            | 輸入重點                               | 成功後可觀察結果                                               |
| --------------- | -------------------------------------- | -------------------------------------------------------------- |
| `checkIn`       | `requestId`，可帶預期 Owner 世代與定位 | 回傳 `ok`。重讀可見新場次及本人有效指標                        |
| `checkOut`      | 同上，MINI App 須指定 `sessionId`      | 回傳 `ok`。原場次具有簽退時間，原配對解除                      |
| `list`          | 可選人員、起訖時間、場次識別           | 回傳封存狀態、世代、管理資格、本人當前場次、跨庫提示及可見明細 |
| `participation` | 可選人員與起訖時間                     | 回傳去重排序的人員清單及每日簽到次數                           |

[LINE 群組命令](application/commands/human/group-check-in.ts)另依綁定與事件時間解析，群組簽退使用 `requestedAt`。目標未綁定、未啟用、無權或多個合格目標分別回傳 `unbound`、`disabled`、`forbidden`、`ambiguous`。未識別本人時回傳 `unauthenticated`。

### 寫入驗收

前置條件與提交順序見[參與契約](ports.md#human-參與配對)。以下各列在其他條件成立時驗收。

| 情境                                           | 預期結果                                                       |
| ---------------------------------------------- | -------------------------------------------------------------- |
| 只有庫摘要或外部協作者讀權，未具本人或成員資格 | `forbidden`。不得查閱場次或打卡                                |
| 指定的預期世代與當前不同                       | `conflict`，不可用舊收據跨世代重送                             |
| 已成功且授權仍有效，同一請求與意圖重送         | 沿用成功結果，即使庫已封存。場次與事件不重複                   |
| 新式收據同鍵但意圖指紋不同                     | `conflict`。舊式收據按既有動作、指定場次與世代比對             |
| 封存後發起新異動                               | `conflict`。不補造簽退                                         |
| 同一人跨庫同時簽到，兩庫均持續有效             | 最多一筆成立。另一筆 `conflict`，重讀僅一個有效指標            |
| 未簽到、在其他庫簽退、指定場次不符或指標損壞   | `conflict`。無新增成功事實                                     |
| 群組簽退請求早於當次簽到                       | `conflict`。相同時間可配對，簽退時間不早於簽到                 |
| 原來源失效後在合格庫重新簽到                   | 可替換指標。舊場次及原歸屬保持不變                             |
| 提交中途失敗                                   | 同筆交易全部回滾。結果不明時沿用原請求識別重試，重驗資格及收據 |

業務拒絕不寫入成功場次、成功收據或活動事件。群組可另記拒絕及回覆。有效配對的完整判定見[配對設計](DESIGN.md#有效配對)。

#### 定位邊界

未設定半徑時略過圍籬。啟用時，令 `r` 為半徑、`d` 為距離、`a` 為精度，單位皆為公尺，依序套用[圍籬規則](domain/human/check-geofence.ts)。

| 條件         | 結果                  |
| ------------ | --------------------- |
| 無法取得距離 | `location-required`   |
| `d − a > r`  | `outside-geofence`    |
| `d + a > r`  | `location-inaccurate` |
| `d + a ≤ r`  | 繼續配對判定          |

### 查詢驗收

- **MUST** 依當前資格限定人員範圍。普通使用者僅查本人，管理者可依成員篩選。指定收據場次僅回本人符合條件的紀錄。
- **MUST** 依簽到時間套用 `[from, until)`。一般明細按簽到時間降冪最多 50 筆，當前配對另行解析。
- **MUST** 以 `Asia/Taipei` 分日。完整統計超過 5,000 筆時報錯，避免以截斷結果代表全部。
- **MUST NOT** 由其他庫有效配對提示揭露對端場次或座標。

### 候選能力驗收門檻

| 類別         | 啟用前應能證明                                                    | 尚待決定                                                           |
| ------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| 人力配置     | 指派與實際參與可分別追查，未簽到也能辨識原配置                    | 排班來源、跨作業衝突、請假對配置的影響                             |
| 新增財務預留 | 同一支用重送不重複消耗，拒絕時不留下部分扣款                      | 預留與釋放時點，沿用[既有容量與交易邊界](#spec-財務容量與交易證據) |
| 實體設備     | 依[設備驗收表](ports.md#設備預約候選契約)驗證排他競爭、重送與對帳 | 時段端點、取消、維護期間及授權政策                                 |
| 資訊引用     | 更新文件不改寫固定版次，撤權後引用無法繞過來源讀權                | 版本保存、撤回及可披露欄位                                         |

### 驗證入口

[領域邊界值](tests/domain/participation.test.ts) · [群組資格](tests/application/human/group-check-in.test.ts) · [公開契約](../../../tests/integration/access-activity-operation-contracts.test.ts) · [交易與並行](../../../tests/integration/activity.test.ts) · [具名權限](../../../tests/integration/repository-named-access.test.ts) · [群組重送](../../../tests/integration/line-group-interaction.test.ts)

以上為可追查的測試入口。候選能力尚無交付驗收。

### Human 最小模型

本節對應[人力操作](ports.md#人力操作)。原簽到簽退見[現行操作](#spec-現行操作)。僅保留 Participation 與 Leave，不推導薪資、工時或排班。

| 行為                      | 輸入與前置條件                     | 成立後                                       | 拒絕情境                                   |
| ------------------------- | ---------------------------------- | -------------------------------------------- | ------------------------------------------ |
| StartMovement、StartBreak | 本人、作業、區間種類、可信操作時間 | 留下開始時間                                 | 時間倒退、同類區間未結束                   |
| EndMovement、EndBreak     | 本人同一作業與已開始的同類區間     | 保留起訖時間，可再次開始                     | 未開始、種類不符、已結束                   |
| CorrectParticipation      | 本人、補正起訖、原因、可選原場次   | 保留原始觀測及補正證據，缺漏整次時可單獨補登 | 反向區間、未來時間、空白原因、冒用他人場次 |
| RequestLeave              | 本人、開始與結束時間               | 產生待審申請                                 | 空時段、反向時段、無效時間                 |
| ApproveLeave、RejectLeave | 已授權審核者、待審識別             | 保存決定人及時間                             | 未授權、重複處置                           |
| CancelLeave               | 申請人與待審識別                   | 保留取消事實                                 | 非本人或已結案                             |

- **MUST** 以來源確認的本人與作用域執行操作。識別及時間由可信端驗證，時間採 Unix 毫秒。
- **MUST** 保留原始簽到簽退證據。補正不偽造即時定位、重新發布原事件或自動改寫財務結果。
- **MUST NOT** 將請假視為簽退，或由核准推導已完成調班。
- **MUST** 拒絕時保持原狀。正式接線時，操作、不可變事實與重送收據須同筆提交。

<a id="spec-第一版操作政策"></a>

#### 第一版操作政策

- **MUST** 移動與休息分別配對，允許重疊及交錯結束。簽退不受未結束區間阻擋，也不代填結束時間。區間歸屬本人與作業，可在沒有簽到場次時使用。
- **MUST** 補卡與請假由本人在組織庫提出。僅當前有管理資格的其他人能核准或拒絕。本人只能撤回自己的待審申請。
- **MUST** 已結案的申請保留申請人、內容、決定人與時間。核准補卡以獨立補正紀錄呈現，未經核准的申請不作有效補正。
- **MUST** 明細只供本人及當前組織庫管理者查閱。移轉後以當前 Owner 世代隔離，封存禁止新異動。

<a id="spec-資訊清冊與固定引用"></a>

### 資訊清冊與固定引用

- **MUST** 先依可信身分與當前來源權限查詢。可讀空庫回傳空清冊，無權沿用來源的不可見結果。
- **MUST** 從 Content.File 投影檔案識別、標題、目前版次識別與版號，按標題再按檔案識別排序。清冊不含內文、物件路徑或授權快照。
- **MUST** 固定引用核對來源、作用域、資產與版次。拒絕錯庫、錯檔、缺版與撤權，不以最新版補缺。
- **MUST** Issue 維持關係所有權，寫入時在同一交易確認作業、來源權限、歸屬世代與指定版次。移轉後依來源現行政策重驗，歷史引用不授予新權限。
- **MUST NOT** 改變既有 File 清單、歷史、下載或 Issue 證據的操作識別與資料形狀。

<a id="spec-財務容量與交易證據"></a>

### 財務容量與交易證據

- **MUST** 在同一預算識別與世代下，以非負安全整數計算可用點數。容量扣除未收回的子撥配與直接消耗後不得為負，子層已耗用部分不再從父層重扣。
- **MUST** 容量摘要只投影預算作用域、兩個世代、版本、容量、撥配、直接消耗及可用額度。當前費率與歷史費率由 Finance 另行授權。
- **MUST** Points 在原交易內驗證當前資格、發行者與持有人，再核對交易 ID、來源組織及財務意圖。具名對帳收據只揭露交易識別、類型、增減量與原交易引用。
- **MUST** 核對發放識別、正安全整數金額與方向。沖銷須有不同識別、等額反向增減及正確原交易引用。無權或查無收據沿用 forbidden，證據矛盾回傳 mismatch。
- **MUST NOT** 調整預算及帳本寫入邊界、授權、重送、沖銷回補或原幣核銷政策。Financial 不新增帳本或跨域寫入。
