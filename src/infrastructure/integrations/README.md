# 平台與外部能力

[現行架構 · 外部 SDK 套件](../../../docs/development/architecture.md#外部-sdk-套件)

Firebase 的 Web SDK、部署及模擬器歸屬見 [Firebase 整合](firebase/README.md)；伺服器特權能力見 [Firebase Admin](firebase-admin/README.md)。

定位工具直接使用瀏覽器 Geolocation API。[定位工具](../../app/features/geolocation/index.ts)

先依 [唯一判定原則](../README.md#唯一判定原則) 確認責任屬於 Integrations，再按 Provider、能力與執行環境定位。業務輸入、結果與資源授權歸來源 Context。[Infrastructure](../README.md) · [Composition](../../bootstrap/README.md)

## 具名入口

- 執行環境 （瀏覽器）→ index.browser.ts；執行環境 （伺服器）→ index.server.ts；index.browser.ts → Firebase Web。
- index.browser.ts → Maps 與 LINE 瀏覽器能力；index.server.ts → Firebase Admin；index.server.ts → Maps 與 LINE 伺服器能力。
- index.server.ts → CWA、OpenAI、Telegram。

[瀏覽器入口](../index.browser.ts) · [伺服器入口](../index.server.ts)

兩端保留 Firestore 具名 API。瀏覽器不可載入伺服器入口。平台內部直接依賴實作，Feature 與 Bootstrap 保留具名匯入、來源 Port 與延遲載入。

## 能力矩陣

依使用情境查平台提供的能力及限制。正式部署與外部服務仍需各自驗收。

| 原生能力／協定                                 | 用途與消費者                                                              | 不可推論的保證／驗收                                                                                                                                                                                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Firebase Admin App / Google Auth / Vercel OIDC | Admin App 與聯合身分供 Auth、Firestore、Storage 使用                      | 環境完整驗證、App 生命週期固定；取得服務帳戶不代表業務授權。正式 WIF 仍須在授權部署驗收。[契約](../../../tests/contract/provider-boundaries.test.ts)                                                                                                         |
| Firebase Auth / App Check                      | IAM、Account 與 LINE 登入使用身分驗證及 Session                           | 驗證、撤銷、來源帳戶存在及來源授權分開；App Check 不取代授權。[平台驗收](../../../tests/contract/platform-auth.test.ts)                                                                                                                                      |
| Firestore Transaction / read-only snapshot     | Persistence、知識條目、Issue 與 LINE 派送資格共用交易範圍                 | SDK 決定原子提交、回滾、隔離及重試；scope 不可跨嘗試留存。[交易驗收](../../../tests/integration/firebase-transaction-boundary.test.ts)                                                                                                                       |
| Firestore Query / Snapshot                     | 伺服器分頁讀取，瀏覽器訂閱集合或單一變更文件                              | 分頁不是完整資料覆蓋；快取與待提交寫入非來源真相，觀察者生命週期與當前資格獨立。[Web SDK 驗收](../../../tests/integration/firebase-client-snapshot-boundary.test.ts)[瀏覽器驗收](../../../tests/browser/loading-boundaries.spec.ts)                          |
| Cloud Storage JSON API                         | Content 文件、修訂與 LINE 附件                                            | 原生建立前置條件、有限期限、取消；Storage 與 Firestore 非同一原子交易。[Provider 前置條件](https://cloud.google.com/storage/docs/request-preconditions) · [Storage 驗收](../../../tests/integration/firebase-storage-boundary.test.ts)                       |
| Telegram Bot API                               | [選用的私聊 Webhook](../../bootstrap/operations/telegram/index.server.ts) | [私聊 /ping](telegram/README.md) 使用 Firestore 去重，未綁定業務身分。                                                                                                                                                                                       |
| LINE Login / LIFF                              | Account 與 Firebase Session 核對 ID Token 及使用者資料                    | 受眾、issuer、期限、Provider、Channel 與原始 session；SDK client profile 不等於可信 principal。[協定](../../../tests/contract/line-auth.test.ts)                                                                                                             |
| LINE Webhook / Messaging                       | 驗簽後透過 Inbox 與 Outbox 處理群聊和 Repository 通知                     | 原始 bytes 驗簽、事件去重、固定 Retry Key；[接受證明](line/messaging/delivery/retry-protocol.server.ts) 不是實際送達，24 小時窗口由原生協定限制。[Webhook](../../../tests/integration/webhook.test.ts) · [Worker](../../../tests/integration/worker.test.ts) |
| LINE Service Message                           | 通知 Session 與傳送端                                                     | token rotation 與額度獨立於 Messaging Retry Key；目前無正式啟動或派送入口。[LINE 契約](../../../tests/contract/line-api-contract.test.ts)                                                                                                                    |
| LINE Rich Menu / native API                    | CLI、發布及個人選單對帳                                                        | 外部設定變更與發布須獨立授權。                                                                                                                                                                                                                               |
| OpenAI Responses / Transcription               | Content 與 Conversation 使用語音轉錄及結構化回應                          | 有限推論期限、模型輸出驗證；`store: false` 不保證零保留，無自動重複計費重送。[工具驗收](../../../tests/integration/external-tools.test.ts)                                                                                                                   |
| CWA / Maps REST、Maps Browser SDK              | 儲存庫位置、地址、地圖與天氣預報                                          | HTTP status、回應 schema 或影像驗證；地圖／預報非領域權威。[工具驗收](../../../tests/integration/external-tools.test.ts)                                                                                                                                     |

伺服器直接 Fetch 走[單次 HTTP](../http/request/upstream.server.ts)，AST 禁止旁路。SDK、認證、期限、結果分類、重試及資料限制由平台管理。

本機核對目標、憑證、初始化、快照與傳輸重送 → 缺口都有實作證據或具名決策？；缺口都有實作證據或具名決策？ （否）→ 暫停擴大遷移；缺口都有實作證據或具名決策？ （是）→ 評估持久化、投遞、執行與觀測的共用需求；本機核對目標、憑證、初始化、快照與傳輸重送 → 正式 WIF、App Check、LINE 與 Maps 真機另驗。

平台與來源沿用[共用執行器](firebase-admin/firestore/unit-of-work.server.ts)，各自決定提交邊界。Redis、通用 CRUD 或全域工作框架須有量測或消費者證據。

## 驗收

`pnpm check:architecture` 與 `pnpm check:bundle` 驗證模組和瀏覽器邊界。依能力以測試或本機模擬器核對協定輸入、結果、失敗與恢復。外部平台要求補正式入口驗收時依各平台指引執行。 [Firebase](firebase/README.md) · [LINE 整合架構](line/README.md)
