# OpenAI Integration

[Current architecture · External SDK packages](../../../../docs/development/architecture.md#外部-sdk-套件)

- Source calls summary Adapter after confirming purpose and data authorization → structuredResponse composes schema; structuredResponse composes schema → requestOpenAI and readStructuredOutput; requestOpenAI and readStructuredOutput (rejected or incomplete) → Report failure, no adoptable candidates.
- requestOpenAI and readStructuredOutput (complete output) → Matches actual data structure?; Matches actual data structure? (No) → Report failure, no adoptable candidates; Matches actual data structure? (Yes) → Source use case verifies authorization and version, decides whether to adopt.

Model output is for review only; it cannot directly become domain facts or trigger commands.

[Request limits](request.server.ts) · [Response parsing](structured-response.server.ts) · [Recognition and Issue templates](recognition/) · [Candidates](conversation-candidates.server.ts) · [Media](conversation-media.server.ts) · [Summaries](conversation-summary.server.ts)

Bootstrap injects the Port required by consuming use cases. Reuse shared request and response mechanisms for new recognition types.

[Scope rules](AGENTS.md) · [External tool tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/external-tools.test.ts) · [Conversation verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts)
