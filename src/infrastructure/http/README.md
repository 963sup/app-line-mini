# HTTP 技術邊界

[現行架構 · Infrastructure 技術實作](../../../docs/development/architecture.md#infrastructure-技術實作)

HTTP 層提供傳輸中立的請求限制、取消、回應及 Server Function middleware。業務授權、來源契約與 URL 宣告仍由 Context、Bootstrap、Routes 各自持有。

| 位置                                                                                 | 責任                                   |
| ------------------------------------------------------------------------------------ | -------------------------------------- |
| [request/bounded-body.server.ts](request/bounded-body.server.ts)                     | 不可信本文的有界讀取                   |
| [request/upstream.server.ts](request/upstream.server.ts)                             | 單次上游請求、期限、取消及回應串流釋放 |
| [response/json-endpoint.server.ts](response/json-endpoint.server.ts)                 | 契約式 JSON 邊界                       |
| [response/private-json.server.ts](response/private-json.server.ts)                   | 私有 JSON 回應                         |
| [middleware/server-function-middleware.ts](middleware/server-function-middleware.ts) | RPC 共用傳輸 middleware                |

新增技術功能先確認實際消費者，依 Request、Response 或 Middleware 安置；具體業務 HTTP Adapter 歸 [Routes](../../routes/api/)。外部 SDK 的具名請求與回應映射歸各 [平台整合](../integrations/README.md)。

[作用域規則](AGENTS.md) · [技術分工](../README.md)

## Provider HTTP

[upstreamResponse](request/upstream.server.ts) 保留原生 HTTP status 與回應，供 LINE 驗證等需自行判定拒絕的協定使用；同檔 upstream 保留既有失敗映射與數字狀態契約。兩者共用一次 Fetch、redirect:error、AbortSignal 與有限期限；回應本文沿用該期限，不自動重送有副作用的操作。被捨棄的本文取消；成功下載仍串流傳回，Adapter 不回傳無關的外部錯誤本文。SDK 內部 HTTP 不以此機制替換。 [協定驗收](../../../tests/integration/external-tools.test.ts)
