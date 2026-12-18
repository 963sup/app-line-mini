# OpenAI Integration

[Current architecture · External SDK packages](../../../../docs/development/architecture.md#外部-sdk-套件)

Bootstrap binds authorized use cases to named capabilities and supplies the Resource vector model to [embeddings](embeddings.server.ts). The provider verifies the returned model, dimensions and index order.

- [Transport](request.server.ts) authenticates one HTTP attempt with a deadline.
- [Structured output](structured-output.server.ts) builds strict JSON formats and decodes completed responses. Refusals, missing text and malformed JSON cannot produce candidates.
- [Conversation requests](structured-response.server.ts) apply [metering](conversation-cost.server.ts) when supplied. The [assistant check](assistant-check.server.ts) bounds the body before decoding it and accounts for usage independently of answer validity.
- [Recognition](recognition/) and [media](conversation-media.server.ts) handle document and audio requests. [Outbound adapters](../../../adapters/out/integrations/) own summary and candidate prompts, evidence references, attachment policy and diagnostic outcomes. Bootstrap injects the technical capabilities. Only the source use case can adopt reviewed results.

[Scope rules](AGENTS.md) · [External tool tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/external-tools.test.ts) · [Conversation verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts)
