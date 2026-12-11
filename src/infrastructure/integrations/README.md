# 平台與外部能力

Firebase 的 SDK、部署及模擬器歸屬見 [Firebase 整合](firebase/README.md)。

```text
src/infrastructure/integrations/
├── README.md
├── cwa/
├── firebase/
├── google-maps/
├── line/
└── openai/
```

定位工具直接使用瀏覽器 Geolocation API。[定位工具](../../app/features/tools/geolocation/index.ts)

新增平台時沿用該平台的具名目錄，按支援的能力分模組。需要瀏覽器和伺服器版本時以實際執行邊界拆分，例如 Firebase Firestore 的 `firestore.browser.ts` 與 `firestore.server.ts`。平台專屬資料留在 Integration，業務輸入、結果和資源授權由來源 Context 擁有。 [Infrastructure](../README.md) · [Composition](../../bootstrap/README.md)

## 能力矩陣

| 平台        | 原生能力與入口                                                                                                                                   | 消費及驗收                                                                                                                                                                                                               |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CWA         | Server 使用公開預報 REST API、既有伺服器金鑰及 [Valibot 回應驗證](cwa/forecast.server.ts)。                                                      | [工具 HTTP handler](../../routes/api/handlers/tools/tool.http.server.ts) · [協定測試](../../../tests/integration/external-tools.test.ts)                                                                                 |
| Firebase    | [Client 與 Admin SDK](firebase/README.md)分別提供瀏覽器身分與資料接入、Server 身分與持久化。                                                     | Bootstrap 與具名瀏覽器功能 · [交易驗收](../../../tests/integration/context-activation.test.ts)                                                                                                                           |
| Google Maps | [Maps JavaScript API](google-maps/interactive-map.browser.ts)及 Server [Static Maps API](google-maps/distance-map.server.ts)使用各自的環境金鑰。 | [Repository 地址地圖](../../app/features/repository/repository/repository-address-map.tsx)與工具 HTTP handler · [Server 模擬驗收](../../../tests/integration/external-tools.test.ts)                                     |
| LINE        | [Bot SDK、LIFF 與具名 HTTP 協定](line/README.md)依執行環境及 Channel 憑證隔離。                                                                  | [LINE worker](../../bootstrap/operations/line-messaging/line-worker-entry.server.ts)及登入、LIFF、Webhook 等入口 · [worker 測試](../../../tests/integration/worker.test.ts)                                              |
| OpenAI      | [Responses 與轉錄 HTTP Adapter](openai/request.server.ts)使用 Server 金鑰、有限期限及結構化結果驗證。                                            | [文件辨識](../../bootstrap/operations/contract/recognition.server.ts)及[對話處理](../../bootstrap/operations/line-messaging/line-conversation.server.ts) · [協定測試](../../../tests/integration/external-tools.test.ts) |

## 驗收

`pnpm check:architecture` 與 `pnpm check:bundle` 驗證模組和瀏覽器邊界。依能力以測試或本機模擬器核對協定輸入、結果、失敗與恢復。外部平台要求補正式入口驗收時依各平台指引執行。 [Firebase](firebase/README.md) · [LINE 整合架構](line/README.md)
