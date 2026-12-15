# LINE

Messaging API 處理 Webhook、回覆、推播和 Rich Menu。LINE Login 驗證 LINE 身分，MINI App 透過 LIFF 啟動。平台和 Channel 的責任見`../../src/infrastructure/integrations/line/AGENTS.md`。查 SDK 時依[鎖檔](../../pnpm-lock.yaml)分別核對 `@line/bot-sdk`、`@line/liff` 與 `@line/liff-mock`，查 Webhook、Token 或 Rich Menu 的遠端契約時用 LINE 平台文件。

[群組交互設計](../design/line-group-interaction.md) · [群組能力與 UI 接入](line-group-integration.md)

## 本機開發

1. 在獨立終端執行 `pnpm dev:firebase`，再在另一個終端執行 `pnpm dev:simulator`。
2. 在執行資料種子、Vite 或 Worker 的終端設定下列環境變數。LINE 模擬器的網址以終端輸出為準。

   ```sh
   export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
   export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
   export FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
   export LINE_MOCK_PLATFORM_URL='http://127.0.0.1:<port>'
   ```

3. 執行 `pnpm dev:seed` 植入本機測試帳戶。
4. 執行 `pnpm dev:vite`，開啟 Vite 顯示的網址並用 [LIFF Mock](liff-mock.md) 登入。測試聊天指令、回覆或出站派送時，在另一個終端執行 `pnpm dev:worker`，設定同一組 Emulator 與 LINE 模擬器位址。

Firebase CLI 可用 `pnpm dev:firebase --import .data/firebase/workspace --export-on-exit .data/firebase/workspace` 續用既有的 Emulator 匯出資料。首次保存時只需要 `--export-on-exit .data/firebase/workspace`。

## 真機開發

依 [.env.example](../../.env.example) 準備 `.env.line-development`，使用同 Provider 的 LINE 測試頻道及獨立 Firebase 開發專案。以 `.data/cloudflared.yml` 導流至本機 LINE_WORKSPACE_PORT，保護頁面與 HMR，只對 LINE 開放需驗簽的 Webhook。核對本機 `cloudflared --version`，此系統工具獨立於 pnpm 鎖檔。在各自的終端執行 `pnpm dev:vite --real`、`pnpm dev:worker --real` 和 `pnpm dev:tunnel`。從 Console Webhook Verify 及測試手機驗證 HTTPS 導流、LIFF 登入與深層路由。Webhook 另以測試事件確認驗簽、重送去重及回覆或派送結果。依失敗位置回查 Channel、LINE API、工作接線或 Firebase 身分。

### LINE 人工審核試點

使用上述真機開發流程。在同一份 `.env.line-development` 設定 `LINE_DEV_BOT_USER_ID`、`LINE_DEV_REVIEW_OWNER`（申請人）和 `LINE_DEV_REVIEWER`（審核員），填入該測試頻道下三個相異的 LINE user ID。兩個專用測試帳號均需能收到官方帳號私訊。設定變更後重啟 Vite 與 Worker。缺少角色或進入正式環境即停用。僅使用合成企業與隔離測試資料。

1. 申請人私訊「申請開通」，收到待審回覆。
2. 審核員在推播中按 YES 即通過，按 NO 表示名稱不符。申請人收到結果，未通過可另案重送。
3. 任一方私訊「查詢進度」可重讀最新結果。已通過的同版不能重送。變更試點帳號會切換資料範圍，無案件交接。

以 `pnpm firebase:exec "node --test tests/integration/line-review.test.ts"` 驗證 [Webhook 處理器與 Worker](../../tests/integration/line-review.test.ts)。使用本機 LINE 模擬器及 Firebase Emulator，不連線真實平台。測試結束後關閉試點，開發專案內的案件、收據及投遞紀錄仍需由管理者按測試資料規則清理。

## Rich Menu

- Rich Menu 的管理、渲染與發布共用一份 CLI。用 `pnpm line:rich-menu render` 渲染六格選單，`pnpm line:rich-menu render-native` 渲染原生選單，`pnpm verify:rich-menu` 驗證發布行為與渲染。單跑瀏覽器匯出比對可執行 `pnpm exec playwright test --config tests/rich-menu-render/playwright.config.ts`，Playwright 會為該測試產生與清除 CLI 對照檔。正式狀態以指定 Channel 的重新讀取結果驗收。

[開發環境啟動程式](../../scripts/dev/line.ts) · `../../src/infrastructure/integrations/line/AGENTS.md` · [Rich Menu CLI](../../scripts/line/rich-menu.ts) · [發布流程](../../.github/workflows/rich-menu.yml) · [Messaging API](https://developers.line.biz/en/reference/messaging-api/) · [LINE Login](https://developers.line.biz/en/reference/line-login/) · [MINI App](https://developers.line.biz/en/docs/line-mini-app/) · [cloudflared 指令](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/tunnel-useful-commands/)

## LINE 操作入口

| 能力         | 入口與操作                                                                                                                            | 結果及驗收                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1:1 註冊     | 開啟官方帳號私聊，輸入「註冊」，依序填寫顯示名稱和公開 ID。                                                                           | 由 Account 同時建立 LINE 綁定、帳戶和公開 ID，再建立 Firebase Auth 使用者。已註冊時會提示開啟 MINI App。 [身分驗收](../../tests/firebase/line-identity.spec.ts) |
| MINI App     | 從已配置的 LINE URI 開啟 LIFF endpoint，完成 LIFF 初始化及 Firebase 身分交換。                                                        | 已註冊使用者取得工作階段並回到目的頁。身分交換失敗可依頁面提示重試。 [登入旅程](../../tests/e2e/session.spec.ts)                                                |
| Group Chat   | 在選定群組原生標註 Bot 並送出指令。                                                                                                   | 完成查核、綁定、能力設定後操作。 [群組操作](line-group-integration.md#使用者操作)                                                                               |
| Webhook      | 在 [LINE Developers Console](https://developers.line.biz/console/) 的 Messaging API 設定 HTTPS `/api/line/webhook`，啟用並按 Verify。 | 原始本文驗簽後解析，測試事件可依事件 ID 追蹤。簽章不符先核對 Messaging Channel secret。 [Webhook 驗收](../../tests/integration/webhook.test.ts)                 |
| Rich Menu    | 瀏覽 MINI App 的 `/rich-menu` 編輯及匯出；用本頁 CLI 從版本化設定渲染。                                                               | URI 格開啟網址，文字格送訊息，切換格切換選單。匯出後由發布流程更新指定 Channel。 [瀏覽器驗收](../../tests/browser/rich-menu.spec.ts)                            |
| Flex Message | 已有 Flex 建構器及傳輸，建構器支援選用 URI。目前沒有接上產品命令或編輯頁。                                                            | SDK 傳輸可驗證。現有 Webhook 測試覆蓋 Flex 經收件匣及 worker 傳遞。 [Webhook 驗收](../../tests/integration/webhook.test.ts)                                     |

本機由 `.env.example` 核對設定名稱。LINE 公開入口統一由 [line.ts](../../src/environments/line.ts) 提供，Messaging 驗簽及出站使用 `LINE_CHANNEL_SECRET`、`LINE_CHANNEL_ACCESS_TOKEN`。對應使用者時，Messaging 與 MINI App Channel 置於同一 Provider。 [環境變數範本](../../.env.example) · [LINE Messaging 官方規格](https://developers.line.biz/en/reference/messaging-api/) · [LINE MINI App 官方指南](https://developers.line.biz/en/docs/line-mini-app/)

### 驗收缺口

- 群組簽到 Postback 尚未實作。已交付的群組簽到入口是標註 Bot 的文字訊息。
- 1:1 確認、Flex 訊息與 Rich Menu 的本機測試涵蓋內容、接線或渲染。正式手機上的點擊、真實群組通知、LIFF 深層連結及部署 Channel 接線待外部驗收。
- Google Maps 選址案例需要瀏覽器測試金鑰，與 LINE 平台驗收分開。

### Rich Menu 本機產物及發布

- `pnpm line:rich-menu render` 讀取版本化 `rich-menu.json`，預設輸出 `dist/rich-menu/menu.json`、`menu.svg`、`menu.png`，可用 `RICH_MENU_RENDER_DIR` 指定輸出目錄。
- `pnpm line:rich-menu render-native` 使用公開 MINI App 配置組成連結，並產生 `dist/line-native-menu/manifest.json` 及每份選單的圖檔和定義。
- 在瀏覽器編輯頁選擇一格、更新內容與動作，按匯出後核對 PNG 及各格熱區。發布是獨立流程，需事先確認目標 Channel 與授權。

### 從註冊到登入

```mermaid
flowchart LR
  Chat[LINE 1:1 輸入註冊] --> Quick[顯示名稱與公開 ID]
  Quick --> Hook[逐次驗簽與私聊分派]
  Hook --> Account[Account 註冊或取得 Firebase UID]
  Entry[Rich Menu URI 或 MINI App 連結] --> LIFF[LIFF 初始化]
  LIFF --> Exchange[伺服器驗證 LINE 身分]
  Account --> Exchange
  Exchange --> Route[Firebase Session 與目標頁]
```

若私聊沒有提示輸入顯示名稱，先核對訊息是否送到測試官方帳號及 Webhook 是否啟用。若完成註冊後仍無法開啟，先核對註冊所用的 LINE 帳戶、登入 Channel 與 LIFF ID，再從瀏覽器登入旅程的失敗階段定位。 [1:1 註冊接線](../../src/bootstrap/operations/line-identity/line-account-registration.server.ts) · [Firebase Token 交換](../../src/bootstrap/operations/line-identity/line-firebase-token.server.ts)

### LINE 與 Firestore 的交付流程

登入必須取得當次驗證結果，不能排入訊息佇列。瀏覽器 hydration 後，LINE 回呼與具名入口先啟動 LIFF，與登入介面載入重疊。一般回訪先檢查 Firebase，明確登出時不自動登入。初始化失敗只重試原入口，完成前保留回呼網址。

Webhook 驗簽後，須先處理離群等授權變更。可排程的命令依接收方與事件 ID 去重寫入 `lineJobs`。需要可靠推播時，在來源交易寫入 `lineDeliveries`，提交後才呼叫 LINE。Worker 分開處理命令、回覆與推播。即時回覆及對話來源處理仍可能在 Webhook 回應前執行。重送須保留同一收件人、內容與 retry key，平台受理不代表已讀。[派送實作](../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts)

### 公開入口與動態路由

MINI App 端點沿用原路由；根路徑在 LIFF 初始化及 Session 驗證完成後才導向 /home，深層目的地優先。Full、Tall、Compact 的 LINE Login Channel 在 LINE Developers Console 各自配置端點，分別帶 `?lineEntry=full`、`?lineEntry=tall`、`?lineEntry=compact`。端點仍可使用站內資源路徑。初始化選用對應的 LIFF ID，官方 URI 由 `miniAppUrl(entry)` 產生。未提供入口提示時預設 MINI App。已登入時先完成根入口分流才載入 Shell；直接開啟具名路徑不繞經首頁。重新開啟官方 URI 沿用有效入口提示、應用路徑、搜尋參數及非憑證片段，不轉送舊 OAuth 憑證或 LIFF 協定參數。未註冊者依既有私聊或推薦契約取得明確操作指引。

公開入口提示只控制瀏覽器初始化。Token 交換由 LINE 伺服器驗證受信任的 MINI App 或 Login Channel audience。帳戶查詢以 Login Channel 作為 Firebase UID 對應的命名空間。部署驗收須確認既有帳戶記錄使用該 Channel，並在同一 Provider 核對四個入口的 LINE 使用者對應。憑證留在服務端環境。

四入口測試以既有 Login 綁定及 Repository 驗收同一 Firebase UID 與管理權。若同一 LINE subject 在兩個入口已有不同 UID，停止登入與註冊，保留兩份資料供核實。跨 Provider 的使用者識別須另行驗證歸屬。[Firebase 身分驗收](../../tests/firebase/line-identity.spec.ts)

### 三頁原生選單

原生選單由既有瀏覽器公開介面 `grid.ts` 的 `workspaceMenuPages()` 定義（`native-menu.ts` 保留原有匯出入口），編輯器、預覽、PNG 匯出及 `render-native` 共用 `nativeMenus()` 與 `nativeArtwork()`。舊六格設定可從編輯器的「六格選單」入口維護。原生草稿使用獨立儲存鍵；匯出草稿仍需經審查納入版本化來源，發布不讀取瀏覽器草稿。

展開版維持 2500 × 1686，上方頁籤 320 px、中間兩列各 523 px、底部 320 px。業務、日常、服務各含六個功能。既有 Alias main、daily、requests 保持不變。新版原生草稿使用 native-v2，舊草稿保留但不再自動套用。底部固定為收合選單及開啟 MINI App；收合切換至既有 250 px compact Alias，LINE 聊天列仍使用原生選單開關。

| 頁籤 | 功能順序                           | 現行入口與能力核對                                                                                                                                                                      |
| ---- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 業務 | 進度、問題、討論、協作、通報、知識 | 依序開啟 `/dashboard`（個人工作概況）、`/browse/issues`、`/browse/discussions`、`/browse/projects`、`/tools/announcements`（公告）、`/browse/repositories`（選擇有權存取的庫再進 Wiki） |
| 日常 | 簽到、休息、簽退、審查、移動、排程 | 排程開啟 `/tools/calendar`；其他五項尚無明確的正式業務入口                                                                                                                              |
| 服務 | 請假、加班、異動、費用、預約、紀錄 | 費用開啟 `/tools/finance-applications`，紀錄開啟 `/feed`（活動紀錄）；其餘四項尚未開放，排他預約不等同一般行程                                                                          |

未開放功能以 LINE Message Action 傳送「功能名稱尚未開放」。已驗簽 Webhook 的既有即時回覆流程會回覆相同狀態與公告提示，並沿用既有收件及回覆機制。這些動作不執行業務寫入。

本機驗收使用 `pnpm verify:rich-menu`。繁中／英文編輯器均驗證同一組 LINE 原生中文資產及匯出內容。共用依賴、翻譯與編輯器變更只觸發驗證；原生來源變更才自動進入發布候選，共用依賴若需要重發須另行明確授權手動發布。正式發布仍使用既有 `render-native`、`publish-native` 與 Production Rich Menu 工作流程，上傳、Alias 讀回及切換預設的順序沿用原契約。正式 Channel 發布及 LINE 真機切換需另行授權驗收。
