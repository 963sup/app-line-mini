# 平台與外部能力

[現行架構 · 外部 SDK 套件](../../../docs/development/architecture.md#外部-sdk-套件)

Firebase 的 Web SDK、部署及模擬器歸屬見 [Firebase 整合](firebase/README.md)；伺服器特權能力見 [Firebase Admin](firebase-admin/README.md)。

定位工具直接使用瀏覽器 Geolocation API。[定位工具](../../app/features/tools/geolocation/index.ts)

新增平台時沿用該平台的具名目錄，按支援的能力分模組。需要瀏覽器和伺服器版本時以實際執行邊界拆分，例如 Firebase Firestore 的 `firestore.browser.ts` 與 `firestore.server.ts`。平台專屬資料留在 Integration，業務輸入、結果和資源授權由來源 Context 擁有。 [Infrastructure](../README.md) · [Composition](../../bootstrap/README.md)

## 具名入口

- [Infrastructure index.browser.ts](../index.browser.ts) 僅匯出 Firebase Web、Google Maps Browser 與 LINE Browser 能力。
- [Infrastructure index.server.ts](../index.server.ts) 匯出 CWA、Firebase Admin、Google Maps Server、LINE Server、OpenAI 與 Telegram 的具名能力；不可由瀏覽器載入。
- 兩個入口保留既有 Firestore 具名 API；平台內部直接依賴所需實作，不反向匯入上層入口。既有 Feature 與 Bootstrap 的具名匯入及延遲載入保留，不用聚合入口替代特定能力或來源 Port。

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
| LINE Rich Menu / native API                    | CLI 與發布工作流程                                                        | 外部設定變更與發布須獨立授權。                                                                                                                                                                                                                               |
| OpenAI Responses / Transcription               | Content 與 Conversation 使用語音轉錄及結構化回應                          | 有限推論期限、模型輸出驗證；`store: false` 不保證零保留，無自動重複計費重送。[工具驗收](../../../tests/integration/external-tools.test.ts)                                                                                                                   |
| CWA / Maps REST、Maps Browser SDK              | 儲存庫位置、地址、地圖與天氣預報                                          | HTTP status、回應 schema 或影像驗證；地圖／預報非領域權威。[工具驗收](../../../tests/integration/external-tools.test.ts)                                                                                                                                     |

已收斂所有可辨識的直接 server-side Integration Fetch 至 [HTTP 單次請求機制](../http/request/upstream.server.ts)，並以現有 Architecture AST 防止新增旁路。SDK 原生 HTTP、Web SDK 與平台認證仍由各 Integration 管理；Provider-specific 期限、認證、結果分類、重試、資料限制不得移入通用 HTTP helper。

Provider 收斂門檻：先完成已確認的環境、憑證、SDK 初始化、權威快照、傳輸邊界及原生重送語意的本機驗收。Firebase 共用目標配置、LINE Retry Key 接受證明、實際 Messaging runtime 有界請求、媒體有界讀取及 Maps／LIFF 文件生命週期已接線。管理型 LINE SDK 原生傳輸限制採具名隔離決策，不進入 runtime；正式 WIF、App Check、LINE／Maps 真機及其他外部服務驗收仍獨立於本機證據。在 Provider 缺口取得可驗證的實施或具名決策前，不宣告整層收斂或擴大上層遷移。之後再收斂實際共用的 Persistence／Messaging／Execution／Observability 機制。剩餘 Bootstrap 原生交易依 [遷移基線](../../../tests/architecture/bootstrap-transaction-baseline.json) 按實際業務邊界遷移。不新增 Redis、通用 CRUD 或全域工作框架，除非具體量測或已驗證消費者證明必要性。

## 驗收

`pnpm check:architecture` 與 `pnpm check:bundle` 驗證模組和瀏覽器邊界。依能力以測試或本機模擬器核對協定輸入、結果、失敗與恢復。外部平台要求補正式入口驗收時依各平台指引執行。 [Firebase](firebase/README.md) · [LINE 整合架構](line/README.md)
