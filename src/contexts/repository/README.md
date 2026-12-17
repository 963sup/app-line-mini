# Repository 開發導覽

## 路徑責任總覽

[管理與移除](application/commands/repository/manage-repository.ts) · [Issue 協調](application/commands/issue/manage-issue.ts) · [預約](application/commands/actions/appointment.ts) · [協作事件](application/event-handlers/inbox/receive-collaboration.ts) · [私訊重驗](application/event-handlers/delivery/private-activity.ts)

Repository 保有庫及協作事實、角色指派與來源結果；人力配對由 Resource.Human 決策，關係規則取自 IAM 的 Relationship。Content 指本域的公告、群聊、已確認事項及摘要模組，檔案與知識條目由 Resource.Information 維護。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Repository · 庫與協作"]
    Root --> N1["repository · 歸屬與庫"]
    Root --> N2["issue／issue-relation-graph／label／milestone／discussion／wiki · 工作與協作"]
    Root --> N3["branches／commits／tags／push／pull／fork · 版本模型"]
    Root --> N4["action／actions／activity／location／geofence · 操作及結果"]
    Root --> N5["inbox／subscription／delivery · 通知與關注"]
    Root --> N6["pulse／contribution／traffic · 統計"]
    Root --> N7["Content · 公告、群聊、確認事項、每日摘要"]
    Root --> N8["Resource／IAM · 具名來源規則"]
```

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Repository 儲存庫歸屬 → 庫內工作、協作及活動；庫內工作、協作及活動 → 來源事件；Repository 儲存庫歸屬 → 協作收件匣；Resource.Information → 檔案版次；Project → 收錄。

## 程式安置

- 建立、移轉、封存與授權先查 `repository`。版本歷史與分支操作另查[版本模型](model.md#資料版本控制最小-domain-module)。
- 工作狀態與留言查 `issue`，父子及依賴關係查 `issue-relation-graph`。標籤、里程碑、討論與 Wiki 修訂各有獨立模組。
- 簽到簽退查 `activity`，距離與座標查 `location`。活動概況、貢獻統計與流量分別查 `pulse`、`contribution`、`traffic`。
- 追查事件效果時，先區分自動化執行（`actions`）、關注政策（`subscription`）、個人收件（`inbox`）與群組派送（`delivery`）。

- 公告發布、修訂與撤回由 `announcement` 管理。庫內檔案與固定版次由 Resource.Information 管理。
- 知識條目的主張、證據、驗證及發布由 Resource.Information 管理。規劃中的能力另見[設計提案](../resource/domain/information/knowledge-entry-design.md)。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [Issue 與留言管理](../../../tests/e2e/repository-issues.spec.ts)。

[公告收件、已讀與撤權](../../../tests/integration/context-activation.test.ts)

## 群聊與證據

群組配對及在席查核見 [Account](../iam/CONTEXT.md#渠道綁定與交互)。

`conversation` 維護政策、來源與人工決定，`confirmed-item` 從有效證據推導可用事項並維護已確認的對話日期與提醒，`daily-digest` 管理訂閱與摘要時段。Content 負責到期篩選及工作分批入列。追蹤收集與審核時先查[對話用例](application/commands/conversation/)，讀取與揭露查[查詢](application/queries/conversation/)。跨模組交易見[對話架構](../../../docs/design/line/conversation/architecture.md)。

## 公告時間排序切換

首次切換前先確認目標專案及預設資料庫，部署並等待 contentAnnouncements 複合索引可用。暫停舊版公告寫入後執行 `pnpm check:announcement-publication <projectId>`。缺少時間欄位時命令以非零狀態結束，取得資料變更授權後才加 `--write` 以文件建立時間補值。再次唯讀檢查確認 missing 為 0，再切換讀寫版本並恢復發布。若回滾到舊寫入端，重新切換前須再檢查。新版依 publication 和文件鍵降冪續讀，修訂不改發布時間。跨版本載入的舊清單須從首頁重新整理。未提供游標才讀取首頁；格式錯誤、時間超界或無法在當前來源解析的舊游標回傳 invalid，仍可解析的舊游標保留續頁行為。

## 個人公告收件匣讀取

個人收件匣維持完整結果契約。帳戶及候選庫探索沿用既有來源；候選帳戶、去重後的候選庫與公告候選各以 500 為工程容量。公告在同一來源驗權快照內使用剩餘候選預算讀取，多取一筆判定溢位；超限回傳 `limit`（HTTP 422），不披露部分清單或讀取已讀收據。完整結果才依原發布時間與識別排序，收據在同一快照按最多 100 個文件批次讀取、比對當前公告版次。帳戶與庫探索的內部查詢成本另行驗收；不宣稱整條 RPC 僅讀 501 份文件。

## 依驗收目標選模組

- [announcement](domain/announcement/README.md) — 核對限制來源的公告閱覽資格。
- [confirmed-item](domain/confirmed-item/README.md) — 核對確認日期與原始證據的對應。
- [conversation](domain/conversation/README.md) — 群組政策變動後核對證據可用範圍。
- [daily-digest](domain/daily-digest/README.md) — 取消訂閱後檢查下一個摘要窗口。
- [file](../resource/domain/information/file/README.md) — 更新檔案後確認固定引用仍指向原版。
- [knowledge-entry](../resource/domain/information/knowledge-entry/README.md) — 撤回後重新檢查讀者可見內容。

- [actions](domain/actions/README.md) — 區分流程定義與單次執行結果。
- [activity](domain/activity/README.md) — 核對未簽到即簽退的處理。
- [branches](domain/branches/README.md) — 核對分支移動前後指向的提交。
- [commits](domain/commits/README.md) — 檢查提交與父版本的關係。
- [contribution](domain/contribution/README.md) — 依來源紀錄重算同一期間的貢獻。
- [delivery](domain/delivery/README.md) — 綁定失效時重驗派送資格。
- [discussion](domain/discussion/README.md) — 核對答案所屬討論。
- [fork](domain/fork/README.md) — 核對分叉來源與新資源身分。
- [inbox](domain/inbox/README.md) — 核對同一事件在不同收件人通知串的已讀狀態。
- [issue](domain/issue/README.md) — 比對兩個庫內同號 Issue 的狀態，確認關閉操作只影響目標工項。
- [issue-relation-graph](domain/issue-relation-graph/README.md) — 檢查父子或依賴關係形成循環的處理。
- [label](domain/label/README.md) — 檢查跨庫同名標籤的識別。
- [location](domain/location/README.md) — 地址缺少座標時核對距離結果。
- [milestone](domain/milestone/README.md) — 核對工項與里程碑的庫歸屬。
- [pull](domain/pull/README.md) — 比對來源與目標版次差異。
- [pulse](domain/pulse/README.md) — 核對統計窗口邊界的事件。
- [push](domain/push/README.md) — 檢查基準版本過期時的處理。
- [repository](domain/repository/README.md) — 移轉前後比對庫 ID 與直接指派。
- [subscription](domain/subscription/README.md) — 核對取消及重新關注的事件窗口。
- [tags](domain/tags/README.md) — 核對標記所引用的版本。
- [traffic](domain/traffic/README.md) — 檢查同一時段的訪問計數口徑。
- [wiki](domain/wiki/README.md) — 更新頁面後回查舊版。

## 定位與活動施工入口

先讀 [責任與欄位](model.md#定位與活動的目標歸屬)、[操作詞彙](language.md#操作意圖與活動事實) 和 [施工順序](#plan-定位與活動分期)。圖中的目標設計不代表已上線。

| 問題               | 入口                                                        | 圖                                                                 |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| 來源與儲存如何連接 | [現行部署](#architecture)                                   | architecture-beta                                                  |
| 規則如何分工       | [模組設計](#spec-目標模組依賴)                              | classDiagram                                                       |
| 誰提供中心點       | [Location](domain/location/README.md)                       | flowchart                                                          |
| 何時拒絕定位       | [Geofence](domain/geofence/README.md#spec)                  | flowchart                                                          |
| 請求如何變成事實   | [Action](domain/action/README.md#spec-現行寫入時序)         | sequenceDiagram                                                    |
| 哪些狀態能轉移     | [Activity](domain/activity/README.md#spec-現行場次生命週期) | stateDiagram-v2                                                    |
| 哪些紀錄一起變更   | [活動模型](domain/activity/README.md#architecture)          | erDiagram                                                          |
| 如何區分自動化     | [Actions](domain/actions/README.md)                         | [流程分流](domain/actions/README.md#spec-工作流程與打卡分流--spec) |

<a id="architecture"></a>

## 架構與責任

### 責任邊界

歸屬 `repository`。業務邊界見[章程](CONTEXT.md)，跨域關係見[領域地圖](../domain-map.md)。

### 領域模組

- [知識條目](../resource/domain/information/knowledge-entry/README.md)
- [文字公告](domain/announcement/README.md)
- [檔案版次](../resource/domain/information/file/README.md)
- [群聊證據](domain/conversation/README.md)
- [確認事項](domain/confirmed-item/README.md)
- [每日摘要](domain/daily-digest/README.md)

- [協作收件匣](domain/inbox/README.md)
- [儲存庫關注](domain/subscription/README.md)
- [群組派送資格](domain/delivery/README.md)
- [庫與歸屬](domain/repository/README.md)
- [工項生命週期](domain/issue/README.md)
- [工項關係](domain/issue-relation-graph/README.md)
- [討論與答案](domain/discussion/README.md)
- [標籤](domain/label/README.md)
- [里程碑](domain/milestone/README.md)
- [Wiki 版次](domain/wiki/README.md)
- [地點定位](domain/location/README.md)
- [簽到簽退](domain/activity/README.md)
- [貢獻統計](domain/contribution/README.md)
- [活動統計](domain/pulse/README.md)
- [工作流程](domain/actions/README.md)
- [流量觀測](domain/traffic/README.md)
- [分支](domain/branches/README.md)
- [版本提交](domain/commits/README.md)
- [資源分叉](domain/fork/README.md)
- [拉取變更](domain/pull/README.md)
- [推送變更](domain/push/README.md)
- [版本標記](domain/tags/README.md)

### 現行活動拓撲

同一應用處理兩個入口。圖示為邏輯接線，交易與事件處理位於模組化單體內。參見 [操作入口](ports.md)。

- Repository Application；MINI App；LINE Messaging。
- Operations（位於 Repository Application）；Activity Adapter（位於 Repository Application）；Firestore。
- MINI App → Operations；LINE Messaging → Operations；Operations → Activity Adapter。
- Activity Adapter → Firestore。

抽取純規則時維持此部署。來源交易一併保存必要待送工作，獨立消費者失敗不回滾已成立的活動。

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

來源停止披露 → 重驗必要證據；重驗必要證據 （缺少任一來源）→ 遮蔽受保護的衍生內容；重驗必要證據 （仍全部有效）→ 核對目前讀者資格。

[交付階段](CONTEXT.md) · [操作與資格](ports.md) · [判定依據](model.md) · [共用流程](../README.md#變更與驗收流程) · [責任邊界](#architecture)

### 對照案例

可讀的已發布內容 → 撤銷唯一來源讀權；撤銷唯一來源讀權 → 重查列表；撤銷唯一來源讀權 → 持原識別重查引用；重查列表 → 不得披露受保護內容；持原識別重查引用 → 不得披露受保護內容。

[章程](CONTEXT.md) · [knowledge-entry.ts](../resource/domain/information/knowledge-entry.ts) · [相關測試](../../../tests/integration/context-activation.test.ts)

私有庫從 A 移至 B → 保留庫 ID，依目前歸屬重驗讀權；私有庫從 A 移至 B → 重送最初建庫請求；私有庫從 A 移至 B （後續移回 私有庫從 A 移至 B）→ 重送最初建庫請求；重送最初建庫請求 → 不得沿舊收據再次建庫。

[章程](CONTEXT.md) · [repository.ts](domain/repository/repository.ts) · [相關測試](../../../tests/integration/repository-lifecycle.test.ts)

### 跨層驗收

| 合成案例                                 | 應觀察的結果                             |
| ---------------------------------------- | ---------------------------------------- |
| 同一人同時簽到兩個可用庫                 | 最多一筆可配對場次，失敗端無新增成功事件 |
| 授權仍有效，同收據、同意圖、同世代重送   | 返回既有成功，不重複提交                 |
| 同一已存指紋的收據改指紋，或收據世代不同 | 收據判定 conflict，舊資料保持原狀        |
| 啟用圍欄但無可用距離                     | location-required，無新增場次或成功收據  |
| 來源移轉後嘗試配對舊場次                 | 新世代不能補簽退舊場次                   |
| 撤權後讀清單或座標                       | 重新核對讀權，不洩露受保護證據           |
| 有企業歸附的新簽退                       | 核對世代、時間、必要待送工作與事件無座標 |

交易並行及權限另用[整合入口](ports.md)與模擬器驗證。

### 使用者旅程與交付範圍

本人從 MINI App 或已綁定群組發起打卡。下圖聚焦 [Activity 交易](../../infrastructure/persistence/repository/firestore/activity.server.ts)的判定順序。

- 當前資格與指定的預期世代通過？ （否）→ 拒絕或衝突；當前資格與指定的預期世代通過？ （是）→ 已有收據？；已有收據？ （有）→ 對帳，不重複寫入。
- 已有收據？ （無）→ 儲存庫已封存？；儲存庫已封存？ （是）→ 拒絕或衝突；儲存庫已封存？ （否）→ 圍籬判定。
- 圍籬判定 （缺定位、精度不足或超出範圍）→ 回傳對應定位錯誤；圍籬判定 （未設定或通過）→ 配對成立？；配對成立？ （否）→ 拒絕或衝突。
- 配對成立？ （是）→ 原子提交，依權限重讀場次。

[重送對帳](domain/activity/README.md#spec-對照案例) · [圍籬邊界](domain/geofence/README.md#spec-圍欄政策候選--spec) · [場次配對](domain/activity/README.md#spec-活動事實與配對--spec)

第一階段驗收既有行為相容性。移動與休息的生命週期仍是待裁決的候選設計。

[業務裁決](#todo) · [生命週期](domain/activity/README.md#spec-現行場次生命週期)

<a id="spec-目標模組依賴"></a>

### 目標模組依賴

箭頭表示使用關係。Coordinator 代表應用用例的協調責任，實際交易由既有 Adapter 落實。圖中型別是設計角色，無須建置類別框架。

- Coordinator：execute(intent)；Action：action、requestId；Location：sitePoint(site)、distanceInKm(a,b)。
- Geofence：checkGeofence(radius,distance,accuracy)；Activity：checkInOutDecision(active,intent,now)；Coordinator ⇢ Action : receives。
- Coordinator ⇢ Location : resolves；Coordinator ⇢ Geofence : checks；Coordinator ⇢ Activity : decides。

先讀當前授權和交易內快照，再傳純值。Geofence 不查庫，Location 不判定資格，Action 不寫事件。Activity 的決策和必要寫入不得拆成兩次提交。

## 施工順序

移轉後保持資源身分並重驗存取。

<a id="plan-定位與活動分期"></a>

### 定位與活動分期

以下為候選方案。第 2、3 期的模組拆分須先核定，第 5 期另需業務決策。各期可獨立驗證，不限制一般修正或 Workflow 變更。

1. 依 [欄位表](model.md#定位與活動的目標歸屬) 搜尋讀寫端、匯出及測試。保留原始輸入、回應和重讀結果作為相容基線。
2. 按 [Location](domain/location/README.md#plan) 固定座標解析與單位，再按 [Geofence](domain/geofence/README.md#plan) 抽出純政策。逐案比較回應與交易效果，不遷移資料。
3. 依 [Action](domain/action/README.md#plan) 對齊兩入口的意圖與收據，保留既有操作 ID。核對 [Actions](domain/actions/README.md#plan) 的 Workflow 不受影響。
4. 依 [Activity](domain/activity/README.md#plan) 驗證全域配對、世代、歷史與事件。任何差異先保留最小反例，回退該階段的接線再定位。
5. 移動及休息先完成 [待決事項](#todo)，再依序修改契約、純決策、交易、查詢、入口與 UI。每個開始和結束操作成對驗收。
6. 各期按 [驗收矩陣](#spec) 驗證，最後重跑跨入口案例。型別與依賴變更執行 `pnpm typecheck`、`pnpm check:architecture`。

<a id="todo"></a>

## 待核對

- [ ] 移轉後保持資源身分並重驗存取，附操作與測試路徑。

### 活動分期驗收與待決事項

- [ ] 記錄舊資料、收據及兩入口相容基線，附測試路徑。
- [ ] 核對位置與圍欄分離後的錯誤優先序、邊界值及單位。
- [ ] 驗證跨庫競爭、移轉、撤權、延遲命令及事件去重。
- [ ] 決定移動和休息是否必須有有效簽到、能否重疊、簽退時如何處理未結束區間。
- [ ] 逐項決定四個新增意圖的授權、定位要求、時間來源、離線重送、資料保留及事件可見性。核定前不建立正式路由或歷史回填。
