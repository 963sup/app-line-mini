<a id="http-技術邊界"></a>

# HTTP technical boundaries

[Current architecture · Infrastructure technical implementation](../../../docs/development/architecture.md#infrastructure-技術實作)

HTTP layer provides transport-neutral request limits, cancellation, responses, and Server Function middleware. Business authorization, source contracts, and URL declarations remain with Context, Bootstrap, and Routes respectively.

[Browser JSON and native status](request/http-json-client.browser.ts) · [Bounded reads](request/http-bounded-body.server.ts) · [Upstream requests](request/http-upstream.server.ts) · [JSON contracts](response/http-json-endpoint.server.ts) · [Private responses](response/http-private-json.server.ts) · [RPC middleware](middleware/http-server-function-middleware.adapter.ts)

Before adding technical capabilities, identify real consumers and place by Request, Response, or Middleware; concrete business HTTP Adapters belong in [Routes](../../interfaces/routes/api/). Named requests and response mapping for external SDKs belong in respective [platform integrations](../integrations/README.md).

[Scope rules](AGENTS.md)

Browser JSON/status transport is shared by Account, IAM, Repository and Channel-facing Features: one request to each caller’s app-relative path, original Response on HTTP rejection, optional caller cancellation, no automatic retry. Contract-specific rejection mapping, scope, mutation intent, and cache invalidation remain with the caller. Server provider I/O does not use this client.

## Provider HTTP

- Who interprets HTTP rejection? (Platform protocol) → upstreamResponse preserves native Response; Who interprets HTTP rejection? (Existing failure mapping) → upstream preserves numeric status contract; upstreamResponse preserves native Response → Single Fetch with redirect set to error.
- upstream preserves numeric status contract → Single Fetch with redirect set to error; Single Fetch with redirect set to error → Cancellation signal and bounded deadline cover body reading; Cancellation signal and bounded deadline cover body reading (download succeeds) → Return stream.
- Cancellation signal and bounded deadline cover body reading (discard body) → Cancel stream without forwarding unrelated error body.

Neither [entry point](request/http-upstream.server.ts) automatically retries operations with side effects. LINE verification interprets native responses itself; internal SDK transport remains SDK-owned. See protocol verification.

[Bounded reads](request/http-bounded-body.server.ts) measure actual bytes read, default 4.5 MiB; cancel stream and release read lock on excess. [Telegram](../integrations/telegram/README.md) applies the limit before parsing. [Static maps](../integrations/google-maps/google-maps-distance-map.server.ts) discard warnings and non-image responses; Repository RPC separately verifies PNG media type, size, and eight-byte header before encoding.
