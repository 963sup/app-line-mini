# Infrastructure target architecture

The target layout groups technical adapters by responsibility, then by mechanism or provider.
The [infrastructure overview](README.md) describes current entry points and placement rules.
Create a directory when a concrete consumer needs its capability.

## Target directory structure

```text
src/infrastructure/
├── persistence/
│   ├── firestore/
│   ├── storage/
│   └── cache/
├── integrations/
│   ├── firebase/
│   ├── firebase-admin/
│   ├── line/
│   ├── telegram/
│   ├── google-maps/
│   ├── openai/
│   │   ├── transport/    Authenticated HTTP and failure classification
│   │   ├── responses/    Structured text and diagnostics
│   │   ├── embeddings/   Vector requests and position checks
│   │   ├── audio/        Transcription
│   │   ├── files/        PDF and image requests
│   │   └── usage/        Metering and settlement
│   └── cwa/
├── messaging/
│   ├── event-bus/
│   ├── command-bus/
│   ├── inbox/
│   └── outbox/
├── http/
│   ├── client/
│   ├── middleware/
│   ├── request/
│   └── response/
├── execution/
│   ├── scheduler/
│   ├── worker/
│   ├── polling/
│   └── retry/
├── security/
│   ├── authentication/
│   ├── cryptography/
│   └── secrets/
└── observability/
    ├── logging/
    ├── metrics/
    └── tracing/
```

## Placement decisions

- **persistence/** implements consumer-owned data access ports. Group Firestore adapters by
  owning Context within `firestore/`. Use `storage/` for objects and `cache/` for derived data.
- **integrations/** isolates provider SDKs, protocol details and error translation. Keep Firebase
  browser clients separate from privileged Firebase Admin clients.
- **messaging/** coordinates command and event delivery. The inbox detects duplicate deliveries.
  The outbox stages delivery intent in the same transaction as the source change.
- **http/** owns provider-independent requests, responses, middleware and client transport.
- **execution/** runs scheduled jobs, workers and polling loops. Retry mechanisms follow the
  operation's replay policy and budget.
- **security/** provides identity verification, cryptographic operations and secret access.
  The owning Context decides whether the verified actor may perform an operation.
- **observability/** records diagnostic logs, metrics and traces without credentials or private
  payloads.

## Example boundary

For a LINE notification, the source Context decides who receives it. The outbox records the
intent through a Firestore persistence adapter. After commit, a worker invokes the LINE
integration, which uses the shared HTTP client. The worker records the delivery outcome
before acknowledging the work. Bootstrap wires these dependencies.

## OpenAI

Bootstrap 只可匯入 [四個具名入口](integrations/openai/README.md)。transport 與 usage 保持私有。任務指令與候選採納規則不得進入供應商模組。

## Browser maps

The [Google Maps browser adapter](integrations/google-maps/interactive-map.browser.ts) exposes drag completion, camera center, bounds fitting and numbered markers through the shared SDK loader. The App owns candidate order and explicit selection. Server map credentials stay outside the browser.
