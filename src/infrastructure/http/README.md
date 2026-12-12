# HTTP 技術邊界

HTTP 層提供傳輸中立的請求限制、取消、回應及 Server Function middleware。業務授權、來源契約與 URL 宣告仍由 Context、Bootstrap、Routes 各自持有。

## 目錄樹

```text
http/
├── middleware/
├── request/
└── response/
```

| 位置                                                                                 | 責任                    |
| ------------------------------------------------------------------------------------ | ----------------------- |
| [request/bounded-body.server.ts](request/bounded-body.server.ts)                     | 不可信本文的有界讀取    |
| [request/upstream.server.ts](request/upstream.server.ts)                             | 上游請求、期限及取消    |
| [response/json-endpoint.server.ts](response/json-endpoint.server.ts)                 | 契約式 JSON 邊界        |
| [response/private-json.server.ts](response/private-json.server.ts)                   | 私有 JSON 回應          |
| [middleware/server-function-middleware.ts](middleware/server-function-middleware.ts) | RPC 共用傳輸 middleware |

新增技術功能先確認實際消費者，依 Request、Response 或 Middleware 安置；具體業務 HTTP Adapter 歸 [Routes](../../routes/api/)。外部 SDK 的具名請求與回應映射歸各 [平台整合](../integrations/README.md)。

[作用域規則](AGENTS.md) · [技術分工](../README.md) · [外部工具驗收](../../../tests/integration/external-tools.test.ts)
