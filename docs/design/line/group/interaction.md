# LINE 群組交互與資源範圍

[現行架構 · LINE 整合與執行環境約束](../../../development/architecture.md#line-整合與執行環境約束)

LINE 群組提供已連結 LINE 身分的使用者操作資源的入口。Account 擁有群組綁定與能力開關。Account 解析 Firebase UID，IAM 依當前資源事實判定權限，Repository 擁有活動狀態、群組打卡收據與事件。LINE SDK Adapter 驗證平台簽章並回覆訊息。

## Resource Scope

每個範圍以 `{ kind, id }` 定位。伺服器依既有資源與所有權關係解析管理權。

| 資源         | ID                   | 綁定管理權                                             |
| ------------ | -------------------- | ------------------------------------------------------ |
| User         | Firebase UID         | 本人                                                   |
| Enterprise   | Enterprise 帳戶 ID   | 該帳戶有效 Owner                                       |
| Organization | Organization 帳戶 ID | 該帳戶有效 Owner                                       |
| Team         | 既有具名 Team ID     | 擁有此 Team 的 Enterprise 或 Organization 的有效 Owner |
| Project      | 穩定 Project ID      | 個人或組織專案的當前管理者                             |
| Repository   | 穩定 Repository ID   | 個人庫的本人，或組織庫的有效 Organization Owner        |

Team 依所屬帳戶和實例識別。Repository 使用既有 Owner 與 `ownerGeneration`，確保移轉再移回後仍須重新綁定。Enterprise 與 Organization 的關聯及 Team 的指派沿用來源模型。能力與綁定以各自的範圍獨立設定。

管理者設定綁定與能力。成員仍須通過當次來源授權與圍籬驗證。

## 綁定與能力

同一資源可以綁定多個群組，同一群組也可綁定多個資源。每一配對只有一筆紀錄。操作者先在 LINE 群組以平台確認的標註發出「查詢群組 ID」，再由同一 Firebase 帳戶於十分鐘內消耗一次性憑據。建立綁定時啟用群組，管理者逐項啟用所需能力。

機器人離群後，離群時間會使所有較早的查核失效。設定可顯示離群狀態，重新加入並查核後可重綁。停用保留設定，解除綁定會刪除該配對。停用、離群、移轉或公開資格變更後，待送 Issue 關閉通知於發送前重查。

Capability Registry 將能力限制在支援的資源類型。現行能力包含組織 Repository 的簽到簽退，以及公開且未封存的組織 Repository 的 Issue 關閉通知。簽到簽退沿用來源權限與定位圍籬。其他資源可管理綁定，能力清單暫時為空。

## 執行與一致性

<a id="diagram-01"></a>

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

[Account 章程](../../../../src/contexts/account/CONTEXT.md) · [接入指南](../../../development/integrations/line/group-integration.md)

## 責任與資料所有權

| 邊界                      | 權威資料與責任                                                                                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Account                   | `lineGroupBindings`、`lineGroupBindingChanges`、`lineGroupLookups`、`lineGroupDepartures`。綁定與能力窗口。 |
| Repository 收件匣         | `notificationThreads`、`repositorySubscriptions`。個人收件匣、訂閱與 Issue 關閉的群組派送政策。             |
| Account／IAM              | Account 提供 LINE 至 Firebase UID 的身分對應與帳戶事實，IAM 依現有政策評估來源權限。                        |
| Resource.Human            | 判定參與及打卡能力，依當前綁定、Bot 在席和來源資格選出唯一可操作目標；協調互動收據及回覆工作的原子提交。    |
| Repository                | `lineGroupInteractions`、活動狀態、活動不變量、交互收據與領域事件。                                         |
| Bootstrap／Infrastructure | Bootstrap 將操作、權限與 Port 放入同一交易；Infrastructure 實作 Firestore、LINE 驗簽、解析、格式與收送。    |

群組綁定與交互集合保留原名稱和文件鍵。綁定設定在消耗查核憑據的交易內寫入，來源操作與 LINE 回覆的外部送達分別追蹤。Issue 關閉事件由 Repository 發出，Repository 經 Account 讀取綁定，並在排程及送出前重新核對資格。

<a id="diagram-02"></a>

```mermaid
flowchart LR
  Route[HTTP 和 LINE Webhook] --> Bootstrap
  Bootstrap --> Account
  Bootstrap --> IAM
  Bootstrap --> Repository
  Store[Firestore 綁定 Adapter] -->|持久化契約| Account
  Bootstrap --> Human[Resource.Human]
  Line[LINE 訊息 Adapter] -->|純打卡意圖契約| Human
  Human -->|綁定事實契約| Account
  Repository -->|讀取綁定契約| Account
```

| 介面                         | 現有接點                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| LINE Group Chat              | 簽到／簽退文字轉成 `GroupCheckInIntent`，Resource.Human 依綁定及 Repository 來源資格解析唯一可操作資源；Repository 寫入 Activity。 |
| MINI App                     | 管理綁定。簽到動作沿用 Repository 操作及其授權與寫入規則。                                                                         |
| LINE 1:1 Chat／Postback      | 既有帳戶連結入口獨立接入 Account。                                                                                                 |
| Rich Menu／Quick Reply／Flex | LINE 訊息介面承載 URI 或 Postback，依實際動作接入 MINI App 或 Webhook。                                                            |

[LINE Webhook 事件與動作規格](https://developers.line.biz/en/reference/messaging-api/)

### 六邊形橋接：現行接線與驗收目標

以[六邊形依賴規則](../../../development/architecture.md#bridgeinbound-port-與-outbound-port)區分控制流和靜態依賴；Group Binding 不構成新的 Interaction Context。綁定具唯一寫入權威、一次性查核、能力窗口及失效歷史，不是純技術路由映射；LINE 群組在席是必要的渠道證據，不是來源 Grant。

| 具名階段                  | 現行權威或實作（沿實際入口）                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inbound Adapter           | [Webhook receive](../../../../src/infrastructure/integrations/line/messaging/webhook/receive.server.ts) 驗簽後解析， [group-events](../../../../src/infrastructure/integrations/line/messaging/group/group-events.ts) 與 [group-command](../../../../src/infrastructure/integrations/line/messaging/group/group-command.ts) 正規化來源、事件與打卡意圖；RPC/HTTP 解析 [Account Operation](../../../../src/contexts/account/contracts/operations/group-binding/manage-group-binding.contract.ts)。 |
| Inbound Port／Application | [Account 設定用例](../../../../src/contexts/account/application/commands/group-binding/manage-line-group.ts) 管理綁定及 legacy 設定；[Resource.Human 交互用例](../../../../src/contexts/resource/application/commands/human/group-check-in.ts) 選出唯一可操作目標；Repository 寫入活動、裁定[群組通知](../../../../src/contexts/repository/application/event-handlers/delivery/line-group-issue-closed.ts)。                                                                                      |
| 消費方 Outbound Port      | [GroupBindingSettings](../../../../src/contexts/account/application/ports/out/group-binding/group-binding-settings.ts) 定義設定讀寫；Resource.Human 的具名用例 callbacks 定義所需去重、綁定、來源授權、執行、收據及回覆工作；[GroupNotificationSources](../../../../src/contexts/repository/application/ports/out/delivery/group-notification-sources.ts) 定義派送所需來源事實。                                                                                                                  |
| Bootstrap                 | [設定](../../../../src/bootstrap/operations/line-messaging/line-group-notifications.server.ts)、[群組打卡](../../../../src/bootstrap/operations/line-messaging/line-group-interaction.server.ts)、[Conversation](../../../../src/bootstrap/operations/line-messaging/line-conversation.server.ts) 與 [Issue 通知](../../../../src/bootstrap/operations/repository/line-group-delivery.server.ts) 組合來源授權、資料與同一交易。                                                                   |
| Outbound Adapter          | [Account 綁定持久化](../../../../src/infrastructure/persistence/account/firestore/line-group-bindings.server.ts) 執行條件寫入及共同核銷；[Repository 交互收據](../../../../src/infrastructure/persistence/repository/firestore/group-check-in.server.ts) 持久化結果；LINE Inbox/Outbox 及 Messaging runtime client 執行傳輸與可靠交付。                                                                                                                                                           |

### 交易與交付邊界

群組設定、打卡、Conversation 批次收集與 Issue 派送只傳遞 opaque TransactionScope。綁定、收據、對話、Inbox 及 Outbox Adapter 在該次嘗試內解析原生交易。管理用例把同一決策時間交給 bind，用於查核期限、啟用與異動紀錄。重試重新取時，事件時間另行保存。Account 決定初始狀態與能力，Adapter 執行條件核銷及建立技術版號。

Content 的 collectAuthorizedBatch 在同一交易內查閱、驗權及移除失效快照或儲存批次結果。LINE 的 acknowledgeRead 負責已讀協定與失敗診斷，已讀失敗不改變已提交的業務結果。群組打卡的活動、收據及待回覆工作仍共同提交，外部傳送留在提交後。

目前 lookup、departure 和綁定鍵未含 destination。擴充多 Bot 前須確認查核、離群與重送的隔離及既有鍵相容性。附件封存、摘要排程與工具查詢等相鄰組裝仍需各自移除原生交易解析。

## 交互入口與驗收

Conversation Scope 表示聊天來源（群組或 1:1）。Interaction Surface 表示使用者看到的介面，包含 Rich Menu、Quick Reply、Flex 與 MINI App。Interaction Trigger 表示文字、URI 或 Postback。Transport Adapter 則負責簽章、HTTP 或 RPC 邊界。訊息外觀不改變動作的業務身分。

| 入口                      | 判定             | 執行路徑與本機驗收                                                                                                                                                  |
| ------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LINE Group Chat           | 已收斂           | 驗簽後解析文字為 Intent，依群組與能力篩選，再確認來源授權，最後執行 Repository 活動。整合測試涵蓋成功、重送、並發、撤權、停用能力、解除綁定、無效資源、隔離與結果。 |
| LINE 1:1 Chat             | 合理獨立         | 私聊依序輸入註冊、顯示名稱與公開 ID 的 Account 註冊屬身分流程。Firebase 測試涵蓋並發與重送。                                                                        |
| Quick Reply               | 合理獨立         | 舊 `account.register` 按鈕只提示重新輸入「註冊」。                                                                                                                  |
| Postback                  | 合理獨立         | 舊註冊按鈕由已驗簽事件分派。群組簽到 Postback 尚未實作，現有簽到入口為群組文字。                                                                                    |
| Rich Menu                 | 合理獨立         | URI 開啟 MINI App，文字格送出文字，切換格由 LINE 切換選單。渲染測試驗證選單及動作配置。                                                                             |
| Flex Message              | 合理獨立         | 訊息格式由 LINE Adapter 管理。Webhook 測試驗證 Flex 經收件匣到 worker 保留內容。                                                                                    |
| Webhook                   | 已收斂           | 驗簽與事件辨識屬 Transport Adapter，打卡命令進 Repository。Webhooks 以目的地與事件 ID 分隔交付。                                                                    |
| MINI App                  | 已收斂／合理獨立 | 綁定設定進 Account。活動與群組共用 Repository 授權與寫入，保留 HTTP／RPC 契約及 requestId；認證與一般操作沿原 Context。Playwright 驗證群組簽到後在活動頁重讀。      |
| 正式 LINE、部署、地圖金鑰 | 外部環境阻塞     | 本機證據涵蓋模擬與渲染。真機動作、正式部署及需地圖測試金鑰的案例分開驗收。                                                                                          |

[群組活動整合](../../../../tests/integration/line-group-interaction.test.ts) · [群組活動旅程](../../../../tests/e2e/line-group-notifications.spec.ts) · [Webhook](../../../../tests/integration/webhook.test.ts) · [Firebase 身分](../../../../tests/firebase/line-identity.spec.ts) · [Rich Menu](../../../../tests/rich-menu-render/render.spec.ts)

群組簽到的 `GroupCheckInIntent` 和解析後的 `GroupCheckInResult` 由 Repository 定義。群組結果由 LINE Adapter 轉為文字；MINI App 按來源 Operation 回傳業務結果，並以自身的登入與請求契約接入。

[Webhook 及動作規格](https://developers.line.biz/en/reference/messaging-api/) · [LINE 事件入口](../../../../src/bootstrap/operations/line-messaging/line-webhook.server.ts) · [Repository 活動](../../../../src/bootstrap/operations/repository/activity.server.ts)

群組命令結果與訊息本文屬不同資料。Conversation 依[群組訊息治理契約](message-policy.md)決定範圍、處理與刪除。已有手動啟用的摘要入口，未提供聊天歷史瀏覽。

## 六種資源的綁定契約

User 由本人管理，Enterprise、Organization 與 Team 使用所屬帳戶的管理資格。Repository 沿用個人或組織管理資格。Project 契約使用專案 ID 定位，由 Project 提供當前 Owner 與建立世代，IAM 在同一交易判定專案管理權。六種資源共用設定入口。

| 資源                                          | 可設定的能力                                       |
| --------------------------------------------- | -------------------------------------------------- |
| User、Enterprise、Organization、Team、Project | 僅管理群組配對                                     |
| Repository                                    | check-in-out、issue-closed，再依活動與通知政策篩選 |

配對由群組及完整 ResourceScope 定位。查詢須重新授權；新增消耗限時查核憑據，停用保留配對，解除後重新綁定形成新 revision。能力生效時間與綁定世代限制過期事件。分派遇到多個合格目標時須停止並要求明確目標；綁定、在席與能力開關都不能授予來源操作權。群聊收集另由 Conversation 政策決定。

依賴方向為 App → Account 公開契約；Bootstrap → Account、來源 Context 與 IAM；Firestore Adapter 實作 Account Port。設定頁共用同一 Query、Mutation 及操作輸入。新增種類時只擴充識別、來源定位及授權，按需登記能力與來源操作。

綁定、解除及實際設定變更在同一交易建立 lineGroupBindingChanges，保存資源、群組、Owner、操作者、時間與動作。查詢、拒絕及無狀態變更的重送不產生異動紀錄。

### 設定入口與相容契約

六種資源的設定頁組合 Interaction 的 `LineGroupNotifications`。Enterprise 與 Organization 共用帳戶頁；Team 依所有者從團隊頁或企業團隊清單開啟面板。元件持有唯一的綁定 Query 與 Mutation，快取以操作者、種類及 ID 分區。同一 HTTP 路由解析 `LineBindingInput`；所有配對讀寫經 `manageLineGroup` 與同一 Firestore Port。舊 Repository 通知輸入保留單一啟用通知群組的選取規則，再委派同一用例。Conversation 在相同 URL 接收的命令由自己的政策裁定。

新增種類須在 Core 登記識別、提供來源查詢與同交易授權，於 Capability Matrix 指定可用能力，再將共用面板掛入該資源的設定頁。定位器對未知種類拒絕存取，型別檢查會指出尚未覆蓋的分支。需要新來源操作時，該操作仍歸來源 Context。
