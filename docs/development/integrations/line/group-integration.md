# LINE 群組能力接入

## 註冊能力與領域操作

1. 在 Account 的群組能力表登記穩定 ID、顯示名稱與資源類型。LINE 指令文字由 [訊息 Adapter](../../../../src/infrastructure/integrations/line/messaging/group/group-command.ts) 解析成來源命令，例如 Repository 的 `GroupCheckInIntent`。資源可用性取自來源狀態及既有領域規則。 [能力登記](../../../../src/contexts/account/domain/group-binding/capabilities.ts) · [設定資源解析](../../../../src/bootstrap/operations/line-messaging/line-resource-scope.server.ts)
2. 在 Bootstrap 接上來源授權與 Operation，傳入已驗證的操作者和已解析的資源。來源用例維護狀態轉移及事件。跨域寫入在同一 TransactionScope 完成。 [群組交互操作](../../../../src/bootstrap/operations/line-messaging/line-group-interaction.server.ts) · [Repository 活動](../../../../src/bootstrap/operations/repository/activity.server.ts)
3. Webhook 經既有簽章驗證後處理有 Bot 標註的群組訊息。交互先核對來源群組綁定及當前授權，再交由來源用例執行。以相同 LINE 事件測試重送，並從來源資料及交互紀錄核對結果。 [Webhook 組裝](../../../../src/bootstrap/operations/line-messaging/line-webhook.server.ts) · [群組事件解析](../../../../src/infrastructure/integrations/line/messaging/group/group-events.ts)

## 組合設定介面

每一組群組 ID 和完整資源範圍只對應一筆[綁定](../../../../src/contexts/account/domain/group-binding/group-binding.ts)。圖示為邏輯關係，能力及生效時間保存在綁定內。

<a id="diagram-01"></a>

```mermaid
erDiagram
    LINE_GROUP ||--o{ GROUP_BINDING : "群組配對"
    RESOURCE_SCOPE ||--o{ GROUP_BINDING : "資源配對"
    GROUP_BINDING ||--o{ ENABLED_CAPABILITY : "啟用"
    RESOURCE_SCOPE {
        string kind
        string id
    }
    GROUP_BINDING {
        string groupId
        string ownerId
        string revision
        string state
    }
    ENABLED_CAPABILITY {
        string capability
        number activatedAt
    }
```

在資源的 Page 使用 Interaction Feature 公開的 `LineGroupNotifications`，傳入 `resource={{ kind, id }}` 及目前工作階段的 `subject`。群組清單、表單、狀態、能力開關及快取分區由同一 Feature 處理。快取以操作者及完整 Resource Scope 分區，伺服器對每次讀寫重新判定管理權。

`POST /api/line/group-notifications` 使用同一個設定入口。資源式請求送出 `resource`、`action`、適用的 `groupId`、`capability` 及 `enabled`。支援 `inspect`、`bind`、`remove`、`set-state`、`set-capability`。`inspect` 回傳各配對的狀態及可啟用能力。原 Repository 通知請求格式仍由此入口讀寫同一份綁定。

[Feature 入口](../../../../src/app/features/interaction/index.ts) · [輸入契約](../../../../src/contexts/account/contracts/operations/group-binding.input.ts) · [HTTP 入口](../../../../src/routes/api/line/group-notifications/route.ts)

## 驗收

```sh
pnpm firebase:exec 'node --test tests/integration/line-group-interaction.test.ts tests/integration/line-group-notifications.test.ts tests/integration/webhook.test.ts'
pnpm firebase:exec 'pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts'
```

依[使用者操作](#使用者操作)驗收組織庫打卡，簽退須完成同一筆活動。

追溯時使用 `lineGroupInteractions` 的 `eventId`、`subject`、`groupId`、`resource`、`capability`、`action` 與 `result`。以相同的 Firestore 文件 ID 在 LINE 收件匣查回覆狀態。兩者屬伺服器資料，可以在 Emulator UI 或獲授權的環境主控台查閱。

舊開發資料的 Repository 單群組文件須依專案開發資料重置規則重新建立綁定。使用全新的 Emulator 資料即可驗收。部署至測試 Channel 時，依 LINE 指南確認 Bot 加入群組及 Webhook Verify，再用測試群組驗證 LINE 平台實際收送。

[資源與交互設計](../../../design/line/group/interaction.md) · [交互入口與驗收](../../../design/line/group/interaction.md#交互入口與驗收) · [LINE 真機開發](README.md#真機開發) · [Firebase Emulator](../firebase.md#本機與驗收)

## 使用者操作

1. **前置條件**。使用同一 LINE 帳戶完成 1:1 註冊及 MINI App 登入。測試 Channel 已開啟 Bot 加入群組及 Webhook，並在群組加入 Bot。
2. **選資源**。依下表開啟「LINE 群組整合」。一般設定不掛載群組查詢。[實際頁面與測試](../../../../tests/e2e/line-group-notifications.spec.ts)

   | 資源               | 入口                                                      | 已驗證路徑                                  |
   | ------------------ | --------------------------------------------------------- | ------------------------------------------- |
   | User 本人          | Profile → Settings → 集成                                 | `/profile?tab=settings`                     |
   | Organization Owner | 帳戶 Settings → 集成                                      | `/organizations/<id>?section=settings`      |
   | Enterprise Owner   | 帳戶 Settings → 集成                                      | `/enterprises/<id>?section=settings`        |
   | Team               | 所屬帳戶的團隊 Settings → 集成，企業團隊從企業 Teams 選取 | `/organizations/<id>/teams/<slug>/settings` |
   | Project            | 設定 → 集成                                               | —                                           |
   | Repository         | 設定 → 群組，管理該庫所有配對                             | 庫路徑加 `/settings`                        |

   特殊字元由 UI 連結編碼。

3. **綁定**。在 LINE 以原生標註選取 Bot，送出「查詢群組 ID」。十分鐘內將回覆的 ID 貼到同一帳戶下的「LINE 群組 ID」，按「綁定群組」。每個資源配對需要新的查核。過期、已使用、帳戶不符或缺少管理權時不建立綁定。
4. **啟用能力**。按[能力與資格](../../../design/line/group/interaction.md#六種資源的綁定契約)切換。
5. **執行與重讀**。群組原生標註 Bot，輸入「簽到」或「簽退」。多庫用「簽到 <Repository ID>」或「簽退 <Repository ID>」。成功後到該庫「自動化 → 打卡紀錄」（庫路徑加 `/actions/activity`）重讀。需座標時改用 MINI App 儲存庫名稱旁的按鈕。
6. **停止或解除**。關閉能力、切換「啟用群組」，或按「解除綁定」。機器人離群時，面板顯示「機器人已離群」；重新加入後重新查核。

設定 API 範例的 `resource` 為所選資源的穩定識別。以瀏覽器既有 Firebase session 從同源呼叫，`expectedSubject` 使用當前 UID。

```json
{
  "action": "inspect",
  "resource": { "kind": "Repository", "id": "<Repository ID>" },
  "expectedSubject": "<Firebase UID>"
}
```

### Issue 關閉通知

<a id="diagram-02"></a>

```mermaid
sequenceDiagram
    participant R as Repository
    participant Q as 群組派送
    participant W as LINE Worker
    participant G as LINE 群組
    R->>Q: IssueClosed
    Q->>Q: 檢查來源、群組綁定與通知能力
    alt 不符資格
        Q->>Q: 不入列
    else 符合資格
        Q->>Q: 保存待送工作
        W->>Q: 取得工作並重查當前資格
        alt 停用、解除綁定、Bot 離群或來源失去資格
            W->>W: 停止投遞
        else 仍符合資格
            W->>G: 發送關閉通知
        end
    end
```

在合資格的公開、未封存組織庫啟用「Issue 關閉通知」。由具權限的操作者進入該庫 Issues，開啟一個 Issue 並按「關閉 Issue」。先用 Emulator 確認待送紀錄與送出前重查，再以正式或測試 Channel 的真實群組驗收收到通知。 [Issue 操作](../../../../src/app/features/repository/issue/repository-issues.tsx) · [派送驗收](../../../../tests/integration/line-group-notifications.test.ts)

群組內容收集依[群組訊息治理契約](../../../design/line/group/message-policy.md)定義授權、告知、用途及生命週期驗收。現有群組設定面板只管理綁定與已交付能力。

新增資源先按[六種資源的綁定契約](../../../design/line/group/interaction.md#六種資源的綁定契約)核對種類與來源。使用持久 ID，於設定交易內讀取 Owner、建立世代與管理權，再將同一設定元件掛在資源管理頁。能力清單可為空。驗收至少覆蓋未授權讀寫、不同種類使用相同 ID、資源重建及既有 Repository 入口。

### Project 接入驗收

Project 設定頁已使用共用面板。TypeScript、架構邊界與操作清冊檢查通過。隔離 Firestore Emulator 驗證專案管理權、重複綁定的拒絕、成功異動的單筆稽核，以及同 ID 專案重建後舊配對失效。群組交互、通知、時間窗口及群聊治理共 13 項測試通過。後續 Chromium 六種資源旅程已涵蓋 Project，真機項目列於下節。[整合驗收](../../../../tests/integration/line-group-interaction.test.ts)

### 瀏覽器驗收與真機範圍

在隔離工作目錄、Firebase Emulator 和 LINE 模擬器執行以下旅程。

```sh
pnpm firebase:exec 'pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts -g "六種資源|Repository 設定啟用"'
```

六種設定頁使用同一合成群組逐一綁定、重讀、停用、重啟及解除。User 以結束本人工作階段驗證失去管理資格；其他五種在 Emulator 移除有效 Owner 後驗證。失效案例移除來源文件或 Team 記錄，向正式設定端點查詢及寫入，再還原測試資料。六類皆通過 Chromium 實測，包括撤權後以已開啟頁面操作遭拒，並移除失效的群組清單。Repository 的獨立 Chromium 旅程亦已通過，涵蓋啟用簽到簽退、簽到簽退、活動重讀及解除綁定。

**待 LINE 真機驗收**

- 在 LINE 手機客戶端將 Bot 加入測試群組，實際標註 Bot、取得群組 ID，從 LIFF 登入並完成綁定。
- 確認實機簽到、簽退與 Issue 關閉通知的顯示、收件群組與時間。
- 將 Bot 移出再加入，確認平台送達離群事件，舊查核失效並須重新查核。
