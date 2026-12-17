# LINE

Messaging API 處理 Webhook、回覆、推播和 Rich Menu。LINE Login 驗證 LINE 身分，MINI App 透過 LIFF 啟動。平台和 Channel 的責任見`../../../../src/infrastructure/integrations/line/AGENTS.md`。查 SDK 時依[鎖檔](../../../../pnpm-lock.yaml)分別核對 `@line/bot-sdk`、`@line/liff` 與 `@line/liff-mock`，查 Webhook、Token 或 Rich Menu 的遠端契約時用 LINE 平台文件。

[群組交互設計](../../../design/line/group/interaction.md) · [群組能力與 UI 接入](group-integration.md)

## 本機開發

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Firebase["終端一執行 pnpm dev:firebase"] --> Simulator["終端二執行 pnpm dev:simulator"]
    Simulator --> Env["在各終端設定同一組服務位址"]
    Env --> Seed["pnpm dev:seed 植入測試帳戶"]
    Seed --> Vite["pnpm dev:vite 開啟本機頁面"]
    Vite --> Login["以 LIFF Mock 登入"]
    Seed -->|聊天、回覆或派送| Worker["另一終端執行 pnpm dev:worker"]
    Worker --> Chat["驗證訊息收送"]
    Simulator --> Chat
```

在種子、Vite 與 Worker 終端分別套用下列設定。模擬器連接埠以終端輸出為準。

```sh
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
export LINE_MOCK_PLATFORM_URL='http://127.0.0.1:<port>'
```

[LIFF Mock 測試身分](liff-mock.md)

Firebase CLI 可用 `pnpm dev:firebase --import .data/firebase/workspace --export-on-exit .data/firebase/workspace` 續用既有的 Emulator 匯出資料。首次保存時只需要 `--export-on-exit .data/firebase/workspace`。

## 真機開發

依 [.env.example](../../../../.env.example) 準備 `.env.line-development`，使用同 Provider 的 LINE 測試頻道及獨立 Firebase 開發專案。以 `.data/cloudflared.yml` 導流至本機 LINE_WORKSPACE_PORT，保護頁面與 HMR，只對 LINE 開放需驗簽的 Webhook。核對本機 `cloudflared --version`，此系統工具獨立於 pnpm 鎖檔。在各自的終端執行 `pnpm dev:vite --real`、`pnpm dev:worker --real` 和 `pnpm dev:tunnel`。從 Console Webhook Verify 及測試手機驗證 HTTPS 導流、LIFF 登入與深層路由。Webhook 另以測試事件確認驗簽、重送去重及回覆或派送結果。依失敗位置回查 Channel、LINE API、工作接線或 Firebase 身分。

### LINE 人工審核試點

使用上述真機開發流程。在同一份 `.env.line-development` 設定 `LINE_DEV_BOT_USER_ID`、`LINE_DEV_REVIEW_OWNER`（申請人）和 `LINE_DEV_REVIEWER`（審核員），填入該測試頻道下三個相異的 LINE user ID。兩個專用測試帳號均需能收到官方帳號私訊。設定變更後重啟 Vite 與 Worker。缺少角色或進入正式環境即停用。僅使用合成企業與隔離測試資料。

1. 申請人私訊「申請開通」，收到待審回覆。
2. 審核員在推播中按 YES 即通過，按 NO 表示名稱不符。申請人收到結果，未通過可另案重送。
3. 任一方私訊「查詢進度」可重讀最新結果。已通過的同版不能重送。變更試點帳號會切換資料範圍，無案件交接。

以 `pnpm firebase:exec "node --test tests/integration/line-review.test.ts"` 驗證 [Webhook 處理器與 Worker](../../../../tests/integration/line-review.test.ts)。使用本機 LINE 模擬器及 Firebase Emulator，不連線真實平台。測試結束後關閉試點，開發專案內的案件、收據及投遞紀錄仍需由管理者按測試資料規則清理。

## Rich Menu

[統一契約與出入口（候選設計）](../../../design/line/rich-menu.md)說明共用驗證、編譯、產圖、發布與驗收法則；本指南仍記錄現行操作及待開發業務入口。

管理、[渲染與發布](#rich-menu-本機產物及發布)共用 CLI。`pnpm verify:rich-menu` 驗證發布行為與渲染。單驗瀏覽器匯出用 `pnpm exec playwright test --config tests/rich-menu-render/playwright.config.ts`，自動建立與清除 CLI 對照檔。正式狀態須重讀指定 Channel。

[開發環境啟動程式](../../../../scripts/dev/line.ts) · `../../../../src/infrastructure/integrations/line/AGENTS.md` · [Rich Menu CLI](../../../../scripts/line/rich-menu.ts) · [發布流程](../../../../.github/workflows/rich-menu.yml) · [Messaging API](https://developers.line.biz/en/reference/messaging-api/) · [LINE Login](https://developers.line.biz/en/reference/line-login/) · [MINI App](https://developers.line.biz/en/docs/line-mini-app/) · [cloudflared 指令](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/tunnel-useful-commands/)

## LINE 操作入口

| 能力         | 入口與操作                                                                                                                            | 結果及驗收                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1:1 註冊     | 開啟官方帳號私聊，輸入「註冊」，依序填寫顯示名稱和公開 ID。                                                                           | 由 Account 同時建立 LINE 綁定、帳戶和公開 ID，再建立 Firebase Auth 使用者。已註冊時會提示開啟 MINI App。 [身分驗收](../../../../tests/firebase/line-identity.spec.ts) |
| MINI App     | 從已配置的 LINE URI 開啟 LIFF endpoint，完成 LIFF 初始化及 Firebase 身分交換。                                                        | 已註冊使用者取得工作階段並回到目的頁。身分交換失敗可依頁面提示重試。 [登入旅程](../../../../tests/e2e/session.spec.ts)                                                |
| Group Chat   | 在選定群組原生標註 Bot 並送出指令。                                                                                                   | 完成查核、綁定、能力設定後操作。 [群組操作](group-integration.md#使用者操作)                                                                                          |
| Webhook      | 在 [LINE Developers Console](https://developers.line.biz/console/) 的 Messaging API 設定 HTTPS `/api/line/webhook`，啟用並按 Verify。 | 原始本文驗簽後解析，測試事件可依事件 ID 追蹤。簽章不符先核對 Messaging Channel secret。 [Webhook 驗收](../../../../tests/integration/webhook.test.ts)                 |
| Rich Menu    | 瀏覽 MINI App 的 `/rich-menu` 編輯及匯出；用本頁 CLI 從版本化設定渲染。                                                               | URI 格開啟網址，文字格送訊息，切換格切換選單。匯出後由發布流程更新指定 Channel。 [瀏覽器驗收](../../../../tests/browser/rich-menu.spec.ts)                            |
| Flex Message | 已有 Flex 建構器及傳輸，建構器支援選用 URI。目前沒有接上產品命令或編輯頁。                                                            | SDK 傳輸可驗證。現有 Webhook 測試覆蓋 Flex 經收件匣及 worker 傳遞。 [Webhook 驗收](../../../../tests/integration/webhook.test.ts)                                     |

本機由 `.env.example` 核對設定名稱。LINE 公開入口統一由 [line.ts](../../../../src/environments/line.ts) 提供，Messaging 驗簽及出站使用 `LINE_CHANNEL_SECRET`、`LINE_CHANNEL_ACCESS_TOKEN`。對應使用者時，Messaging 與 MINI App Channel 置於同一 Provider。 [環境變數範本](../../../../.env.example) · [LINE Messaging 官方規格](https://developers.line.biz/en/reference/messaging-api/) · [LINE MINI App 官方指南](https://developers.line.biz/en/docs/line-mini-app/)

### 驗收缺口

- 群組簽到 Postback 尚未實作。已交付的群組簽到入口是標註 Bot 的文字訊息。
- 1:1 確認、Flex 訊息與 Rich Menu 的本機測試涵蓋內容、接線或渲染。正式手機上的點擊、真實群組通知、LIFF 深層連結及部署 Channel 接線待外部驗收。
- Google Maps 選址案例需要瀏覽器測試金鑰，與 LINE 平台驗收分開。

### Rich Menu 本機產物及發布

- `pnpm line:rich-menu render` 讀取版本化 `rich-menu.json` 渲染六格選單，預設輸出 `dist/rich-menu/menu.json`、`menu.svg`、`menu.png`，可用 `RICH_MENU_RENDER_DIR` 指定輸出目錄。
- `pnpm line:rich-menu render-native` 使用公開 MINI App 配置組成連結，並產生 `dist/line-native-menu/manifest.json` 及每份選單的圖檔和定義。
- 在瀏覽器編輯頁選擇一格、更新內容與動作，按匯出後核對 PNG 及各格熱區。發布是獨立流程，需事先確認目標 Channel 與授權。

### 從註冊到登入

<a id="diagram-02"></a>

```mermaid
flowchart TD
  Chat[LINE 1:1 輸入註冊] --> Quick[顯示名稱與公開 ID]
  Quick --> Hook[逐次驗簽與私聊分派]
  Hook --> Account[Account 註冊或取得 Firebase UID]
  Entry[Rich Menu URI 或 MINI App 連結] --> LIFF[LIFF 初始化]
  LIFF --> Exchange[伺服器驗證 LINE 身分]
  Account --> Exchange
  Exchange --> Route[Firebase Session 與目標頁]
```

私聊未提示顯示名稱，查測試官方帳號與 Webhook 開關。註冊後開啟失敗，核對註冊帳戶、登入 Channel、LIFF ID，再定位瀏覽器登入旅程的失敗階段。

[1:1 註冊接線](../../../../src/bootstrap/operations/line-identity/line-account-registration.server.ts) · [Firebase Token 交換](../../../../src/bootstrap/operations/line-identity/line-firebase-token.server.ts)

### LINE 與 Firestore 的交付流程

登入須當次驗證，不排隊。hydration 後，LINE 回呼與具名入口並行啟動 LIFF、載入登入介面。一般回訪先查 Firebase，明確登出不自動登入。初始化失敗只重試原入口，完成前保留回呼網址。

<a id="diagram-03"></a>

```mermaid
flowchart TD
    A[Webhook 驗簽] --> B[先處理離群等授權異動]
    B -->|可排程命令| C[lineJobs 按接收方與事件 ID 去重]
    D[可靠推播] --> E[來源交易寫入 lineDeliveries] -->|提交後| F[呼叫 LINE]
```

Worker 分別處理命令、回覆與推播。即時回覆與對話來源處理可早於 Webhook 回應。重送沿用收件人、內容與 retry key，受理不等於已讀。[派送實作](../../../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts)

### 公開入口與動態路由

MINI App 沿用原路由，無提示時為預設入口。Full、Tall、Compact 各在 LINE Developers Console 對應的 LINE Login Channel 設定端點，依序帶 `?lineEntry=full`、`?lineEntry=tall`、`?lineEntry=compact`，可用站內資源路徑。依入口選 LIFF ID，以 `miniAppUrl(entry)` 產生官方 URI。

<a id="diagram-04"></a>

```mermaid
flowchart TD
    A[LIFF 初始化與 Session 驗證完成] -->|已登入| B{目的地}
    B -->|有深層或具名路徑| C[直達目標]
    B -->|僅根路徑| D["/home"]
    A -->|未註冊| E[依私聊或推薦契約提示操作]
```

已登入者完成根入口分流才載入 Shell。重開官方 URI 保留有效入口提示、應用路徑、搜尋參數及非憑證片段，排除舊 OAuth 憑證與 LIFF 協定參數。

公開入口提示只控制瀏覽器初始化。Token 交換由 LINE 伺服器驗證受信任的 MINI App 或 Login Channel audience。帳戶查詢以 Login Channel 作為 Firebase UID 對應的命名空間。部署驗收須確認既有帳戶記錄使用該 Channel，並在同一 Provider 核對四個入口的 LINE 使用者對應。憑證留在服務端環境。

四入口測試以既有 Login 綁定及 Repository 驗收同一 Firebase UID 與管理權。若同一 LINE subject 在兩個入口已有不同 UID，停止登入與註冊，保留兩份資料供核實。跨 Provider 的使用者識別須另行驗證歸屬。[Firebase 身分驗收](../../../../tests/firebase/line-identity.spec.ts)

### 三頁原生選單

[grid.ts](../../../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts) 的 `workspaceMenuPages()` 定義原生選單。編輯器、預覽、PNG 匯出與 `render-native` 共用 `nativeMenus()`、`nativeArtwork()`。

- 六格選單與原生選單分開儲存草稿。匯出後須審查納入版本化來源，發布不讀瀏覽器草稿。
- 展開 2500 × 1686，從上到下為頁籤 320 px、兩列各 523 px、底部 320 px。三頁各六項，Alias 依序為 `workspace-menu-main`、`workspace-menu-daily`、`workspace-menu-requests`。
- 預設展開日常頁，三頁均設定 `selected: true`。底部整列開啟 MINI App，收合由 LINE 聊天列原生開關控制。

#### 18 個按鈕的驗收對照

每頁從左到右、先上後下編號 1–6，排除切換頁籤與底列。18 格都是 URI Action，路徑接在 `miniAppUrl()` 後。登入後以 MINI App 工作階段識別本人。開啟、返回與重新整理都不提交業務操作。表內列出導覽目標或使用者確認後才呼叫的[來源操作](../../operations.md)。來源須重驗權限，拒絕時不得新增業務結果。

| 位置與意圖  | URI 路徑                                 | 目標或操作                                     | 身分與拒絕                           | 讀回                           | 測試             |
| ----------- | ---------------------------------------- | ---------------------------------------------- | ------------------------------------ | ------------------------------ | ---------------- |
| 業務 1 進度 | `/dashboard`                             | 個人儀表板                                     | 本人，排除不可見工作                 | 指派給我的未結 Issue、未讀通知 | 導覽             |
| 業務 2 問題 | `/browse/issues`                         | 全域 Issue 清單                                | 庫讀者，撤權後排除                   | 標題及 Issue 詳情連結          | 導覽、清單       |
| 業務 3 討論 | `/browse/discussions`                    | 全域討論清單                                   | 庫讀者，撤權後排除                   | 標題及討論詳情連結             | 導覽、清單       |
| 業務 4 專案 | `/browse/projects`                       | 全域專案清單                                   | 專案讀者，隱藏無權專案               | 可見專案與來源連結             | 導覽、清單       |
| 業務 5 排程 | `/calendar`                              | 近期議程及 Project 日期                        | 依來源讀權過濾                       | 日期、跨月排序、專案週期       | 導覽、協作、對話 |
| 業務 6 知識 | `/browse/repositories?destination=wiki`  | 選庫後進入 Wiki                                | 庫讀者，不能以參數取得讀權           | 所選庫的 Wiki 頁面             | 導覽、Wiki       |
| 日常 1 簽到 | `/quick/participation?action=check-in`   | `repository.activity.checkIn`                  | 本人合資格作業，已有有效場次則拒絕   | 本人有效場次及簽到時間         | 快捷、活動       |
| 日常 2 移動 | `/quick/participation?action=movement`   | `resource.human.startMovement` / `endMovement` | 本人作業，拒絕重複開始或錯配結束     | 本人移動區間起訖               | 快捷、人力       |
| 日常 3 簽退 | `/quick/participation?action=check-out`  | `repository.activity.checkOut`                 | 本人有效場次，無配對或世代不符則拒絕 | 我的活動紀錄有簽退時間         | 快捷、活動       |
| 日常 4 待辦 | `/tasks`                                 | Project 待辦及已確認工作                       | 來源讀者，排除無權項目               | 工作標題與狀態                 | 導覽、協作、對話 |
| 日常 5 休息 | `/quick/participation?action=break`      | `resource.human.startBreak` / `endBreak`       | 本人作業，拒絕重複開始或錯配結束     | 本人休息區間起訖               | 快捷、人力       |
| 日常 6 通報 | `/quick/report`                          | 選庫後 `repository.issue.create`               | 有建立資格，封存或撤權則拒絕         | 依新 Issue 編號開啟並核對標題  | 快捷             |
| 服務 1 請假 | `/quick/participation?action=leave`      | `resource.human.requestLeave`                  | 本人合資格組織庫，排除個人庫         | 本人申請與審核狀態             | 快捷、人力       |
| 服務 2 審批 | `/quick/participation?action=review`     | 人力核准或拒絕，另連至 `/finance/approvals`    | 組織庫管理者，禁止自審與重複決定     | 待審移除，申請人重開看決定     | 快捷、人力       |
| 服務 3 補卡 | `/quick/participation?action=correction` | `resource.human.correctParticipation`          | 本人合資格組織庫，排除個人庫         | 本人申請與審核狀態             | 快捷、人力       |
| 服務 4 費用 | `/finance/applications`                  | 本人請款、費用申請與補證                       | 本人依來源資格申報，撤權則拒絕       | 本人歷史及憑證送出後的待審狀態 | 財務、對話       |
| 服務 5 預約 | `/quick/appointment`                     | `repository.appointment.create` / `cancel`     | 本人有待辦管理權，撤權或換代不執行   | 取消無待辦，到期只建立一筆     | 快捷、預約       |
| 服務 6 公告 | `/feed`                                  | `content.announcement.list`                    | 個人或組織庫讀者，排除僅摘要權限     | 發布內文與時間，失敗可重試     | 導覽             |

[人力規則](../../../../src/contexts/resource/README.md#spec-第一版操作政策)允許移動和休息獨立配對，兩者都不要求先簽到。[單次預約](../../../../src/contexts/repository/domain/actions/README.md)沿用每日 UTC 03:00 掃描，指定時間是執行下限。

#### 驗收證據與缺口

- [發布契約](../../../../tests/rich-menu-publish.test.ts)逐格核對面板座標、LINE 請求熱區、標籤、完整 URI 與路由。[快捷旅程](../../../../tests/e2e/quick-menu.spec.ts)沿用正式路徑，在隔離環境逐格核對網址、標題及瀏覽器返回。知識入口另驗選庫進入 Wiki。通報、預約從未選庫狀態開始，選庫後重新整理並返回，確認沒有新增 Issue 或預約。
- 瀏覽器與旅程案例有[導覽](../../../../tests/browser/mini-app-navigation.spec.ts)、[Wiki](../../../../tests/browser/repositories.spec.ts)、[協作](../../../../tests/e2e/project-collaboration.spec.ts)、[對話](../../../../tests/e2e/line-group-notifications.spec.ts)及[財務](../../../../tests/browser/finance-points.spec.ts)。
- 來源交易案例有[清單](../../../../tests/integration/global-resource-pages.test.ts)、[活動](../../../../tests/integration/activity.test.ts)、[人力](../../../../tests/integration/human.test.ts)、[預約](../../../../tests/integration/appointment.test.ts)及[財務](../../../../tests/integration/finance-disbursement.test.ts)。重送同一請求時須核對持久化結果只有一筆，拒絕時查無新增結果。
- [通報](../../../../tests/e2e/quick-menu.spec.ts)與[費用](../../../../tests/e2e/line-group-notifications.spec.ts)從不帶工作帳戶的選單網址進入，選庫後送出，再透過正式 HTTP 入口重送原請求。應回傳同一筆結果。沿用識別碼改標題或金額時應拒絕，重讀清單只見一筆原始紀錄。
- 仍須逐格從 LINE 真機開啟並返回，核對登入前後目的頁及參數。快捷頁返回 LINE 失敗時應回到 `/home`。

自訂草稿未開放功能仍可用 LINE Message Action 傳送「功能名稱尚未開放」。已驗簽 Webhook 的既有即時回覆流程會回覆相同狀態與公告提示，並沿用既有收件及回覆機制。這些動作不執行業務寫入。

本機驗收使用 `pnpm verify:rich-menu`。繁中／英文編輯器均驗證同一組 LINE 原生中文資產及匯出內容。自動發布依 [GitHub 發布契約](../../../../.github/README.md#公開入口) 判定上次真正發布成功後的原生差異，確認同一 SHA 的 Web 部署成功再由 Production Rich Menu 工作流程同步；無關變更且無待發布差異不寫入 LINE。手動重發仍可使用 `workflow_dispatch`（publish=true）。沿用 production 環境、Alias／Default 回讀及安全清理；正式 Channel 結果與 LINE 真機切換須獨立核對。

### Rich Menu 簽到簽退快捷入口

<a id="rich-menu-participation-entry"></a>

版本化來源使用快捷 URI；正式 Channel 發布與真機驗收另行授權。業務旅程以 [Resource PRD](../../../../src/contexts/resource/PRD.md#rich-menu-participation-journey) 為準，授權、配對、收據及通知交易以 [Resource DESIGN](../../../../src/contexts/resource/DESIGN.md#quick-participation-design) 為準。

沿用 `miniAppUrl()` 產生 Permanent Link；僅允許已知 action，不在 Router loader、初始化、返回或重新整理時提交。原生 Message Action 與 Postback Action 不會自動取得 GPS，不另建一套私聊打卡規則；群組文字打卡維持原契約。三頁 Alias、熱區與預設頁不變。

#### 結果回傳（Callback 體驗）

Rich Menu 的 URI 開啟 MINI App，並非等待回傳值的 RPC。快捷頁確認來源成功後顯示結果，提供返回 LINE 及本人紀錄連結；已註冊本人在官方帳號私聊輸入「開啟本人通知」後，快捷簽到／簽退成功可經既有 Outbox 與 Worker 推送本人結果；「關閉本人通知」或 unfollow 停止後續派送。其他業務結果通知仍未接線。

1. 確認操作 → 既有 Activity RPC → 來源交易成立並保存本人通知事件工作 → 返回業務結果並重讀可核對場次。
2. 顯示來源確認成功及作業，提供查看本人紀錄以核對時間及狀態；未提交時可取消返回 LINE。LINE 內以 `liff.isInClient()` 判斷再使用 `liff.closeWindow()`。外部瀏覽器點選返回時導向首頁。若採自動關閉，須先保證可見成功結果與可回查入口，並驗證不同 LINE 版本與最近使用服務恢復行為；初版採明確「返回 LINE」操作。
3. 已接線的快捷打卡本人通知：既有 LINE Worker 以固定 retry key 派送本人私聊結果，可採文字或 Flex（含授權深連結）。內容不含 GPS 座標、他人資訊、憑證或私密識別；收件人由同 Provider 已驗證的 Account 綁定解析，依當前資格、通知政策、好友／可推播條件及額度處理。LINE API 接受不等於已送達或已讀；關閉頁面不等待外部通知確認，通知失敗不得造成重複打卡。

| 平台能力              | 本案決策                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| `liff.closeWindow()`  | 關閉 LIFF，不提供業務 callback 回傳值；外部瀏覽器不保證有效                                                   |
| `liff.sendMessages()` | 使用者身分發訊息，須適用啟動情境及 chat_message.write；不作權威成功通知、不用它觸發第二次打卡                 |
| Messaging API Push    | 官方帳號發送本人結果；重用既有可靠 Outbox、Worker 和 retry key                                                |
| Service Message       | 已驗證 MINI App 的替代方案，須合適模板與 token；台灣顯示於 LINE MINI App 通知聊天室，不採為原官方帳號私聊回傳 |
| Webhook / Postback    | 接收 LINE 平台事件，不是 URI 頁面返回值；現有群組契約不變                                                     |

官方契約：[Permanent Link](https://developers.line.biz/en/docs/line-mini-app/develop/permanent-links/) · [LIFF closeWindow](https://developers.line.biz/en/reference/liff/#close-window) · [sendMessages](https://developers.line.biz/en/reference/liff/#send-messages) · [LIFF 關閉行為](https://developers.line.biz/en/docs/liff/developing-liff-apps/#behavior-when-closing-the-liff-app) · [Push](https://developers.line.biz/en/reference/messaging-api/#send-push-message) · [重送契約](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/) · [Service Message](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/)（2026-12-17 核對）。

#### 開發順序與驗收入口

| 階段          | 實作定位                                                                                                                                                                                                                                                                                             | 完成條件                                                                                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. 來源契約   | [Human 查詢](../../../../src/contexts/resource/application/queries/human/active-participation.ts)、[Activity 契約](../../../../src/contexts/repository/contracts/operations/activity/repository-activity.contract.ts)                                                                                | 本人有效場次、候選作業及精確結果對帳具名契約；拒絕、隔離及交易測試通過                                                                                                                     |
| 2. 快捷 UI    | 既有 [簽到按鈕](../../../../src/app/features/repository/actions/repository-check-in-buttons.tsx) 與 [Activity RPC](../../../../src/routes/functions/repository/activity/repository-activity.functions.ts)；[快捷頁](../../../../src/app/pages/quick/participation-route.tsx)及 native virtual routes | 共用定位、requestId、命令及查詢；深連結、登入、確認、取消、重開與錯誤恢復                                                                                                                  |
| 3. 通知       | [LINE Outbox](../../../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts)、[交付 Worker](../../../../src/bootstrap/operations/line-messaging/line-delivery.server.ts)                                                                                                      | 本人私聊、固定 retry key、來源／通知一致性與失敗分離；LINE Simulator 證明不重送業務                                                                                                        |
| 4. Rich Menu  | [grid.ts](../../../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts)                                                                                                                                                                                                              | 18 格 URI、Alias 不變；`pnpm verify:rich-menu` 通過                                                                                                                                        |
| 5. 驗收與發布 | 本機隔離驗證及 [真機開發](#真機開發)                                                                                                                                                                                                                                                                 | `pnpm typecheck`、`pnpm check:architecture`、正式 build、活動交易／E2E／Webhook 適用案例；測試 Channel 實際點擊、定位拒絕、成功回查、關閉／恢復、私聊通知及重送；正式 Channel 另經授權發布 |

真機驗收須區分業務提交、LINE 平台受理和實際手機收到，不以模擬器結果宣稱真機成功。先確認 MINI App 目的頁已部署且可用，再改正式選單；不得把未部署 URI 發布為正式入口。
