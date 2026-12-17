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
