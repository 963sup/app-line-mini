# LINE 群組交互與資源範圍

LINE 群組提供已連結 LINE 身分的使用者操作資源的入口。Interaction 擁有群組綁定、能力開關及交互紀錄。Account 解析 Firebase UID，IAM 依當前資源事實判定權限，Repository 擁有活動狀態與事件。LINE SDK Adapter 驗證平台簽章並回覆訊息。

## Resource Scope

每個範圍以 `{ kind, id }` 定位。伺服器依既有資源與所有權關係解析管理權。

| 資源         | ID                   | 綁定管理權                                             |
| ------------ | -------------------- | ------------------------------------------------------ |
| User         | Firebase UID         | 本人                                                   |
| Enterprise   | Enterprise 帳戶 ID   | 該帳戶有效 Owner                                       |
| Organization | Organization 帳戶 ID | 該帳戶有效 Owner                                       |
| Team         | 既有具名 Team ID     | 擁有此 Team 的 Enterprise 或 Organization 的有效 Owner |
| Project | 穩定 Project ID | 個人或組織專案的當前管理者 |
| Repository   | 穩定 Repository ID   | 個人庫的本人，或組織庫的有效 Organization Owner        |

Team 依所屬帳戶和實例識別。Repository 使用既有 Owner 與 `ownerGeneration`，確保移轉再移回後仍須重新綁定。Enterprise 與 Organization 的關聯及 Team 的指派沿用來源模型。能力與綁定以各自的範圍獨立設定。

## 綁定與能力

同一資源可以綁定多個群組，同一群組也可綁定多個資源。每一配對只有一筆紀錄。操作者先在 LINE 群組以平台確認的標註發出「查詢群組 ID」，再由同一 Firebase 帳戶於十分鐘內消耗一次性憑據。建立綁定時啟用群組，管理者逐項啟用所需能力。

機器人離群後，離群時間會使所有較早的查核失效。設定可顯示離群狀態，重新加入並查核後可重綁。停用保留設定，解除綁定會刪除該配對。停用、離群、移轉或公開資格變更後，待送 Issue 關閉通知於發送前重查。

Capability Registry 將能力限制在支援的資源類型。MVP 提供組織 Repository 的簽到簽退，以及公開且未封存的組織 Repository 的 Issue 關閉通知。簽到簽退沿用來源權限與定位圍籬。其他資源可管理綁定，能力清單暫時為空。

## 執行與一致性

```mermaid
flowchart LR
  UI[資源設定] --> Binding[群組綁定與能力]
  LINE[LINE 事件] --> Webhook[驗簽與事件解析]
  Webhook --> Identity[LINE 身分解析]
  Identity --> Scope[群組及資源定位]
  Binding --> Scope
  Scope --> IAM[來源授權]
  IAM --> Activity[Repository 活動操作]
  Activity --> Audit[交互紀錄與回覆工作]
  Audit --> Reply[LINE SDK 回覆]
```

「簽到」或「簽退」會在來源群組內尋找事件當時已生效、當下仍可用且操作者有權操作的 Repository。只有一個候選時直接操作。候選多於一個時，請在指令後附上 Repository ID。群組訊息只回覆操作狀態。查不到、已停用與來源拒絕共用群組提示，稽核紀錄保留實際結果。

Firestore 交易共同提交來源活動、交互紀錄與既有 LINE 收件匣的待回覆工作。以 LINE 目的地和 `webhookEventId` 去重。稽核紀錄保留來源群組、Firebase UID、已解析資源、能力、動作、事件時間及執行結果。未識別或無唯一目標時欄位為空。LINE 回覆狀態由既有收件匣追蹤，受平台 reply token 有效期限制。

[Interaction 章程](../../src/contexts/interaction/CONTEXT.md) · [接入指南](../development/line-group-integration.md)

## 責任與資料所有權

| 邊界                      | 權威資料與責任                                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Interaction               | `lineGroupBindings`、`lineGroupLookups`、`lineGroupDepartures`、`lineGroupInteractions`。綁定、能力、唯一資源解析及結果記錄。 |
| Notification              | `notificationThreads`、`repositorySubscriptions`。個人收件匣、訂閱與 Issue 關閉的群組派送政策。                               |
| Account／IAM              | Account 提供 LINE 至 Firebase UID 的身分對應與帳戶事實，IAM 依現有政策評估來源權限。                                          |
| Repository                | 來源資源、活動狀態、活動不變量與領域事件。                                                                                    |
| Bootstrap／Infrastructure | Bootstrap 將操作、權限與 Port 放入同一交易；Infrastructure 實作 Firestore、LINE 驗簽、解析、格式與收送。                      |

四個群組集合保留原名稱和文件鍵。綁定設定在消耗查核憑據的交易內寫入，來源操作與 LINE 回覆的外部送達分別追蹤。Issue 關閉事件由 Repository 發出，Notification 經 Interaction 讀取綁定，並在排程及送出前重新核對資格。

```mermaid
flowchart LR
  Route[HTTP 和 LINE Webhook] --> Bootstrap
  Bootstrap --> Interaction
  Bootstrap --> Account
  Bootstrap --> IAM
  Bootstrap --> Repository
  Bootstrap --> Notification
  Notification -->|讀取綁定契約| Interaction
  Store[Firestore 綁定 Adapter] -->|持久化契約| Interaction
  Line[LINE 訊息 Adapter] -->|交互意圖契約| Interaction
```

| 介面                         | 現有接點                                                                |
| ---------------------------- | ----------------------------------------------------------------------- |
| LINE Group Chat              | 簽到／簽退文字轉成 `InteractionIntent`，由群組綁定解析唯一可操作資源。  |
| MINI App                     | 管理綁定。簽到動作沿用 Repository 操作及其授權與寫入規則。              |
| LINE 1:1 Chat／Postback      | 既有帳戶連結入口獨立接入 Account。                                      |
| Rich Menu／Quick Reply／Flex | LINE 訊息介面承載 URI 或 Postback，依實際動作接入 MINI App 或 Webhook。 |

[LINE Webhook 事件與動作規格](https://developers.line.biz/en/reference/messaging-api/)

## 構件移交

| 原責任位置                                    | 現行位置                                                                                                                                                                                                                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notification 群組綁定、限時憑據               | [Interaction Domain](../../src/contexts/interaction/domain/binding/group-binding.ts)                                                                                                                                                                                                     |
| Notification 交互指令與紀錄                   | [Interaction 用例](../../src/contexts/interaction/application/commands/interaction/dispatch-line-group.ts)、[意圖](../../src/contexts/interaction/domain/interaction/interaction-intent.ts)、[結果紀錄](../../src/contexts/interaction/domain/interaction/line-group-interaction.ts)     |
| Notification 能力配置與生效判斷               | [Interaction 能力](../../src/contexts/interaction/domain/capability/capabilities.ts)、[生效判斷](../../src/contexts/interaction/domain/capability/active-line-capability.ts)                                                                                                             |
| Notification 設定用例、Port 及輸入            | [Interaction 設定](../../src/contexts/interaction/application/commands/binding/manage-line-group.ts)、[Port](../../src/contexts/interaction/application/ports/out/binding/group-binding-settings.ts)、[輸入](../../src/contexts/interaction/contracts/operations/group-binding.input.ts) |
| Notification Firestore Adapter 與群組設定畫面 | [Interaction 持久化](../../src/infrastructure/persistence/interaction/firestore/line-group-bindings.server.ts)、[Interaction Feature](../../src/app/features/interaction/index.ts)                                                                                                       |
| 混合綁定與派送的 Bootstrap                    | [Interaction 綁定操作](../../src/bootstrap/operations/interaction/line-group-bindings.server.ts)、[Notification 派送組裝](../../src/bootstrap/operations/notification/line-group-delivery.server.ts)                                                                                     |
| 領域層的 LINE 文字解析                        | [LINE 訊息 Adapter](../../src/infrastructure/integrations/line/messaging/group/group-command.ts)                                                                                                                                                                                         |

## 交互入口與驗收

Conversation Scope 表示聊天來源（群組或 1:1）。Interaction Surface 表示使用者看到的介面，包含 Rich Menu、Quick Reply、Flex 與 MINI App。Interaction Trigger 表示文字、URI 或 Postback。Transport Adapter 則負責簽章、HTTP 或 RPC 邊界。訊息外觀不改變動作的業務身分。

| 入口                      | 判定             | 執行路徑與本機驗收                                                                                                                                                  |
| ------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LINE Group Chat           | 已收斂           | 驗簽後解析文字為 Intent，依群組與能力篩選，再確認來源授權，最後執行 Repository 活動。整合測試涵蓋成功、重送、並發、撤權、停用能力、解除綁定、無效資源、隔離與結果。 |
| LINE 1:1 Chat             | 合理獨立         | 文字註冊提示與確認後的 Account 註冊屬身分流程。Firebase 測試涵蓋並發與重送。                                                                                        |
| Quick Reply               | 合理獨立         | 註冊的確認按鈕送出 `account.register` Postback，沿用同一 Account 註冊。Webhook 測試驗證按鈕資料與 1:1 限制。                                                        |
| Postback                  | 合理獨立         | 目前交付的註冊確認由已驗簽事件分派。群組簽到 Postback 尚未實作，現有簽到入口為群組文字。                                                                            |
| Rich Menu                 | 合理獨立         | URI 開啟 MINI App，文字格送出文字，切換格由 LINE 切換選單。渲染測試驗證選單及動作配置。                                                                             |
| Flex Message              | 合理獨立         | 訊息格式由 LINE Adapter 管理。Webhook 測試驗證 Flex 經收件匣到 worker 保留內容。                                                                                    |
| Webhook                   | 已收斂           | 驗簽與事件辨識屬 Transport Adapter，群組命令才進 Interaction。Webhooks 以目的地與事件 ID 分隔交付。                                                                 |
| MINI App                  | 已收斂／合理獨立 | 綁定設定進 Interaction。活動與群組共用 Repository 授權與寫入，保留 HTTP／RPC 契約及 requestId；認證與一般操作沿原 Context。Playwright 驗證群組簽到後在活動頁重讀。  |
| 正式 LINE、部署、地圖金鑰 | 外部環境阻塞     | 本機證據涵蓋模擬與渲染。真機動作、正式部署及需地圖測試金鑰的案例分開驗收。                                                                                          |

[群組活動整合](../../tests/integration/line-group-interaction.test.ts) · [群組活動旅程](../../tests/browser/line-group-notifications.spec.ts) · [Webhook](../../tests/integration/webhook.test.ts) · [Firebase 身分](../../tests/firebase/line-identity.spec.ts) · [Rich Menu](../../tests/rich-menu-render/render.spec.ts)

群組簽到的 `InteractionIntent` 和解析後的 `InteractionResult` 維持在 Interaction 契約。群組結果由 LINE Adapter 轉為文字；MINI App 按來源 Operation 回傳業務結果，並以自身的登入與請求契約接入。

[Webhook 及動作規格](https://developers.line.biz/en/reference/messaging-api/) · [LINE 事件入口](../../src/bootstrap/operations/line-messaging/line-webhook.server.ts) · [Repository 活動](../../src/bootstrap/operations/repository/activity.server.ts)

群組命令結果與訊息本文屬不同資料。Conversation 依[群組訊息治理契約](line-group-message-policy.md)決定範圍、處理與刪除。已有手動啟用的摘要入口，未提供聊天歷史瀏覽。

## 六種資源的綁定契約

User 由本人管理，Enterprise、Organization 與 Team 使用所屬帳戶的管理資格。Repository 沿用個人或組織管理資格。Project 契約使用專案 ID 定位，由 Project 提供當前 Owner 與建立世代，IAM 在同一交易判定專案管理權。六種資源共用設定入口。

|資源|可設定的能力|
|---|---|
|User、Enterprise、Organization、Team、Project|僅管理群組配對|
|Repository|attendance、issue-closed，再依活動與通知政策篩選|

配對由群組及完整 ResourceScope 定位。查詢須重新授權；新增消耗限時查核憑據，停用保留配對，解除後重新綁定形成新 revision。能力生效時間與綁定世代限制過期事件。分派遇到多個合格目標時須停止並要求明確目標；綁定、在席與能力開關都不能授予來源操作權。群聊收集另由 Conversation 政策決定。

依賴方向為 App → Interaction 公開契約；Bootstrap → Interaction、來源 Context 與 IAM；Firestore Adapter 實作 Interaction Port。設定頁共用同一 Query、Mutation 及操作輸入。新增種類時只擴充識別、來源定位及授權，按需登記能力與來源操作。

綁定、解除及實際設定變更在同一交易建立 lineGroupBindingChanges，保存資源、群組、Owner、操作者、時間與動作。查詢、拒絕及無狀態變更的重送不產生異動紀錄。

### 設定入口與相容契約

六種資源的設定頁組合 Interaction 的 `LineGroupNotifications`。Enterprise 與 Organization 共用帳戶頁；Team 依所有者從團隊頁或企業團隊清單開啟面板。元件持有唯一的綁定 Query 與 Mutation，快取以操作者、種類及 ID 分區。同一 HTTP 路由解析 `LineBindingInput`；所有配對讀寫經 `manageLineGroup` 與同一 Firestore Port。舊 Repository 通知輸入保留單一啟用通知群組的選取規則，再委派同一用例。Conversation 在相同 URL 接收的命令由自己的政策裁定。

新增種類須在 Core 登記識別、提供來源查詢與同交易授權，於 Capability Matrix 指定可用能力，再將共用面板掛入該資源的設定頁。定位器對未知種類拒絕存取，型別檢查會指出尚未覆蓋的分支。需要新來源操作時，該操作仍歸來源 Context。
