# HTTP 技術邊界

[現行架構 · Infrastructure 技術實作](../../../docs/development/architecture.md#infrastructure-技術實作)

HTTP 層提供傳輸中立的請求限制、取消、回應及 Server Function middleware。業務授權、來源契約與 URL 宣告仍由 Context、Bootstrap、Routes 各自持有。

[有界讀取](request/bounded-body.server.ts) · [上游請求](request/upstream.server.ts) · [JSON 契約](response/json-endpoint.server.ts) · [私有回應](response/private-json.server.ts) · [RPC middleware](middleware/server-function-middleware.ts)

新增技術功能先確認實際消費者，依 Request、Response 或 Middleware 安置；具體業務 HTTP Adapter 歸 [Routes](../../routes/api/)。外部 SDK 的具名請求與回應映射歸各 [平台整合](../integrations/README.md)。

[作用域規則](AGENTS.md) · [技術分工](../README.md)

## Provider HTTP

- 誰解讀 HTTP 拒絕？ （平台協定）→ upstreamResponse 保留原生 Response；誰解讀 HTTP 拒絕？ （既有失敗映射）→ upstream 保留數字狀態契約；upstreamResponse 保留原生 Response → 單次 Fetch，redirect 設為 error。
- upstream 保留數字狀態契約 → 單次 Fetch，redirect 設為 error；單次 Fetch，redirect 設為 error → 取消訊號與有限期限涵蓋本文讀取；取消訊號與有限期限涵蓋本文讀取 （下載成功）→ 串流回傳。
- 取消訊號與有限期限涵蓋本文讀取 （捨棄本文）→ 取消串流，不轉送無關錯誤本文。

[兩個入口](request/upstream.server.ts)都不自動重送有副作用的操作。LINE 驗證使用原生回應自行判讀，SDK 內部傳輸仍由 SDK 管理。參見[協定驗收](../../../tests/integration/external-tools.test.ts)。

[有界讀取](request/bounded-body.server.ts)依實讀位元組計量，預設 4.5 MiB，超量取消串流並釋放讀鎖。[Telegram](../integrations/telegram/README.md)在解析前套用上限。[靜態地圖](../integrations/google-maps/distance-map.server.ts)捨棄警告與非圖片回應，Repository RPC 另核對 PNG 媒體型別、大小與八位元組檔頭後才編碼。
