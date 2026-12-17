# 模擬環境與測試資料

建立可重建的本機資料、LINE HTTP simulator 與 LIFF Mock；驗收仍使用正式入口與隔離環境。

繼承 `../AGENTS.md` 與 `AGENTS.md`。現行架構依 [architecture.md](../docs/development/architecture.md)。

## 職責矩陣

| 構件      | 所有權                                          | 不負責             |
| --------- | ----------------------------------------------- | ------------------ |
| config/   | 模擬模式及測試值                                | 正式配置           |
| firebase/ | 本機 Emulator 守衛及種子                        | 正式資料重置或遷移 |
| fixtures/ | 合成事件、資料與協定樣本                        | 真實個資或有效憑證 |
| line/     | LINE Messaging、MINI App Mock 與 HTTP simulator | 業務授權政策       |

## 靜態依賴

<a id="diagram-01"></a>

```mermaid
flowchart TD
  subgraph OWN["mocks/"]
    C["config/"]
    F["firebase/"]
    X["fixtures/"]
    L["line/ · messaging / mini-app / simulator"]
  end
  subgraph DEP["來源與消費者"]
    T["tests/"]
    P["package.json / scripts/"]
    E["Firebase Emulator"]
    API["平台公開協定 / LIFF Mock"]
  end
  T --> X
  T --> F
  P -->|本機接線| F
  P -->|模擬啟動| L
  F --> E
  F --> X
  L --> C
  L --> X
  L -->|協定依據| API
```

圖為資料與模擬接線摘要；平台協定不是正式服務連線。正式 Bundle 不得包含非預期測試替身。

## 依賴白名單

| 來源               | 允許依賴                           | 禁止或限制                          |
| ------------------ | ---------------------------------- | ----------------------------------- |
| config/、fixtures/ | 合成資料、必要公開契約             | 禁止真實個資、有效權杖及正式憑證    |
| firebase/          | 本機 Emulator、來源資料契約        | 寫入前檢查 Auth、Firestore、Storage |
| line/              | 官方 Mock、公開平台協定及本機 HTTP | 禁止正式平台回退                    |

## 內部構件分類

| 構件                | 安置規則                         |
| ------------------- | -------------------------------- |
| fixture             | fixtures/                        |
| seed／環境守衛      | firebase/                        |
| LINE HTTP simulator | line/simulator/                  |
| LIFF Mock           | line/mini-app/                   |
| 模擬接線            | line/start-simulator.ts、config/ |

## 程式安置決策樹

<a id="diagram-02"></a>

```mermaid
flowchart TD
  START["新增構件"] --> Q0
  Q0{"合成測試資料或事件？"} -->|是| A0["fixtures/"]
  Q0 -->|否| Q1
  Q1{"Firebase 種子或本機檢查？"} -->|是| A1["firebase/"]
  Q1 -->|否| Q2
  Q2{"LINE HTTP 模擬？"} -->|是| A2["line/simulator/"]
  Q2 -->|否| Q3
  Q3{"LIFF／Messaging Mock？"} -->|是| A3["line/mini-app/ 或 line/messaging/"]
  Q3 -->|否| END
  END["正式實作歸 src/，測試歸 tests/"]
```

## 公開入口

本機互動開發依 [LINE 指南](../docs/development/integrations/line/README.md#本機開發) 啟動 Emulator、種子與 LINE HTTP simulator。主瀏覽器和 Firebase 瀏覽器整合透過 `test:serve` 建立測試身分與啟動 Vite，`start-simulator.ts` 在該程序啟動或連接 loopback LINE 模擬器。Webhook fixture 經正式原始本文驗簽。[命令定義](../package.json)

## 命名規範

依平台、事件與資料情境命名，區分 fixture、seed、simulator 與 config；不建立無需求的假資料生成層。

## 狀態與快取管理

初始資料可重建、案例隔離，寫入限本機 Emulator；重送與並行依測試契約核對結果。模擬投遞記錄不是正式平台證據。

### LINE 訊息模擬範圍

- [訊息重送](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)以單一模擬器實例為界。首次接受後 24 小時內，同鍵重送回傳 409 和原請求 ID。Push 同時保留原順序的訊息 ID 與[適用的引用權杖](https://developers.line.biz/en/docs/messaging-api/get-quote-tokens/)。到期後可重新接受。重啟實例不保留收據。
- 驗證端點和實際派送共用訊息數量及一般文字長度檢查。Multicast 限 1 至 500 個使用者 ID。Push 與 Multicast 的統計單位至多一個。拒絕時不消耗重送鍵或額度。
- 預設與 Scoped 測試身分可用各自的合成 Access Token 查詢 UserInfo 及申請服務通知權杖。權杖格式與有效性限本機測試資料。
- [契約測試](../tests/contract/line-api-contract.test.ts)驗證本機回應與可觀察副作用。訊息物件的完整欄位、實際送達、計費與真人帳戶資格仍需平台驗收。

## Mini App 帳戶與查詢

合成測試帳戶與 LIFF Mock 提供登入情境；Mock Profile 不等於可信 Principal，資源授權與查詢須經正式入口及對應 SDK 身分。

## 錯誤處理

模擬必要成功、拒絕、重送及不支援情境；缺少本機配置立即失敗，不回退正式服務，保留原始診斷。

## 開發範例

[seed.ts](firebase/seed.ts) 在建立測試身分前使用 [require-emulators.ts](firebase/require-emulators.ts) 核對 Auth、Firestore、Storage 三個 loopback 位址，再核對 Firebase demo 專案。[line-webhook.ts](fixtures/line-webhook.ts) 提供簽章測試資料。

## 機械化驗收

| 檢查                                      | 通過條件                     |
| ----------------------------------------- | ---------------------------- |
| pnpm check:env:firebase                   | 三個 Emulator 可用且目標正確 |
| 受影響 Node／Emulator 測試                | 資料可重建、隔離與拒絕       |
| LINE 協定、驗簽測試                       | 符合測試涵蓋協定             |
| pnpm build；pnpm check:bundle（接線變更） | 正式產物隔離                 |
| 真實平台差異記錄                          | 不以模擬替代實際平台驗收     |

## 驗收

依 [LINE](../docs/development/integrations/line/README.md) 與 [LIFF Mock](../docs/development/integrations/line/liff-mock.md) 指南驗收；禁止使用正式寫入憑證及真實資料。

## 多組織工作情境

在專案根目錄執行以下命令。開啟 Vite 顯示的本機網址，從「本機模擬的 LINE 使用者」挑選身分。切換身分請用新的無痕視窗或先登出。結束服務後，本次 Emulator 的變更不匯出。

```bash
VITE_MOCK_WORKSPACE=1 pnpm firebase:exec "pnpm test:serve"
```

未開啟時沿用 Local developer 與 Local owner。開啟後另有十個已註冊身分及一個訪客。具獨立測試 scope 的瀏覽器仍使用原本兩個隔離身分。開關只控制本機種子、模擬選單及模擬 LINE 憑證，不能開啟正式環境的驗證捷徑。

北區、南區各有同名的 operations 儲存庫、季度計畫及營運團隊。企業營運團隊只連結北區。開啟 `/quick/participation?action=check-in`，對照目前符合資格的目標。選庫不會自動簽到。

| 登入名稱 | 初始關係 | 驗證重點 |
| --- | --- | --- |
| Demo guest | 未預先註冊 | 出現註冊說明 |
| Demo personal | 個人庫擁有者 | 僅本人 personal 庫 |
| Demo owner | 企業與兩區直接擁有者 | 兩區可管理 |
| Demo north member | 北區成員及營運團隊成員 | 由組織團隊取得 write |
| Demo enterprise team | 企業名冊及連結團隊成員 | 由連結進入北區，不取得北區團隊 write |
| Demo multi organization | 北、南兩區成員 | 同名兩庫可選，跨庫不可重複簽到 |
| Demo member and collaborator | 北區成員及南區外部 write | 兩庫可協作，只有北區可簽到 |
| Demo external writer | 北區庫直接 write | 可協作，不可簽到 |
| Demo external admin | 北區庫直接 admin | 可管理該庫，未取得組織成員身分 |
| Demo summary reader | 北區庫具名摘要讀者 | 只可看到摘要 |
| Demo invitee | 南區庫受邀者 | 從通知頁明確接受，未接受前無權限 |

[種子](firebase/business-workspace.ts) 先透過 IAM 建立模擬使用者。企業、組織與團隊名冊是直接建立的初始狀態，未驗證建立流程。儲存庫、專案、授權及邀請走來源用例。簽到與簽退由實際 Resource.Human 操作產生，不預寫進行中的場次。所有測試身分、邀請及活動僅限 demo Emulator。

同一 Emulator 的 `mockWorkspaces/business-v1` 記錄初始化完成，重跑不覆寫授權或重發邀請。識別衝突或初始化中斷時會停止，請改用全新隔離 Emulator。以下驗收命令各自建立獨立環境，整合測試會實際撤權。

```bash
pnpm firebase:exec "node --import ./mocks/firebase/require-emulators.ts --test tests/integration/mock-workspace.test.ts"
VITE_MOCK_WORKSPACE=1 pnpm firebase:exec "pnpm exec playwright test tests/browser/mock-workspace.spec.ts"
pnpm firebase:exec "pnpm exec playwright test tests/browser/mock-workspace.spec.ts"
```

## Guest 單庫入門

每次只啟動一種情境。用新瀏覽器工作階段開啟終端顯示的 127.0.0.1 網址，點「開啟 LINE 私聊模擬」，或直接進入同站的 `/__mock/chat`。允許本機彈出視窗，保留聊天室分頁。按 Ctrl+C 結束伺服器及暫時的 Emulator，再切換情境。

| 啟動命令 | 操作 |
| --- | --- |
| `pnpm dev:guest` | 註冊後點「開啟 MINI App」→「建立資源」→「建立程式庫」，回聊天室點簽到、簽退。 |
| `VITE_MOCK_WORKSPACE=summary pnpm firebase:exec "pnpm test:serve"` | 註冊前先開啟摘要邀請連結。註冊後回到原視窗，預覽、確認接受。只授予單庫摘要讀權。 |
| `VITE_MOCK_WORKSPACE=member pnpm firebase:exec "pnpm test:serve"` | 先點「接受邀請」開啟通知頁。註冊後回原視窗點「重試」→「邀請」，接受組織邀請後可簽到、簽退。 |
| `VITE_MOCK_WORKSPACE=collaborator pnpm firebase:exec "pnpm test:serve"` | 同樣從通知頁確認 operations 的 write 邀請，可開啟文件，沒有簽到資格。 |

先點「加入好友」。在聊天室按「開始註冊」，依提示輸入合成顯示名稱與公開 ID，例如 Demo newcomer、demo-newcomer。邀請情境預先建立示範組織名冊及唯一儲存庫。摘要連結由 IAM 事先簽發，連結中的權杖只用於本機測試，不寫入瀏覽器儲存空間。具名邀請需要已註冊的 UID，同一邀請重送使用固定 attempt，由 IAM 去重。

選單取自正式定義，透過本機 LINE API 讀回個人或預設選單，另查 IAM 註冊狀態。訊息由合成簽章進入 Webhook，URI 在同站新視窗開啟，切頁時查核來源選單、目標別名與個人綁定，透過已簽章的 postback 模擬切頁成功。聊天室讀回已發布 PNG，核對尺寸與熱區後按比例疊加可點擊區域。未驗證真機焦點、LINE 切頁事件投遞或正式發布。單庫是測試資料規模，原預設登入及 `VITE_MOCK_WORKSPACE=1` 多庫情境仍獨立。

執行 `pnpm test:guest` 依序驗證四個情境。每次重建 Emulator，從選單按鈕進入功能頁，核對帳戶、邀請狀態與最終庫數。個人旅程用 390px 視窗驗證訪客頁及三個註冊後分頁的圖片尺寸、熱區中心、作用中分頁與實際切換，另以「使用說明」驗證訊息回覆。
