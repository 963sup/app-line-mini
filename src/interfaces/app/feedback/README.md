<a id="feedback共用操作回饋"></a>

# Feedback: Shared Operation Feedback

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Only map and present feedback; do not determine business success conditions or automatically retry.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Feedback"]
    Root --> N1["feedback-failure-text.model.ts · Error codes and public error text"]
    Root --> N2["feedback-read-failure.view.tsx · ReadFailure presentation"]
    Root --> N3["i18n · Localized messages"]
```

[Current Architecture · Responsibility and Acceptance Matrix](../../../../docs/development/architecture.md#職責與驗收矩陣)

Presentation feedback rules → Operation feedback; Presentation feedback rules → Error presentation; Presentation feedback rules → Notification prompts; Business state → Owned by the source.

<a id="責任邊界"></a>

## Responsibility Boundaries

| Responsibility                                                          | Owner                                                 |
| ----------------------------------------------------------------------- | ----------------------------------------------------- |
| Business error semantics, success conditions, and valid states          | Source Context and named Operation                    |
| Operation results, source cache, and domain interaction lifecycle       | Source Feature                                        |
| Multi-step operations, partial success, retries, and recovery           | Source Workflow or Feature, according to actual scope |
| Shared feedback text, error presentation, and notification prompt rules | feedback                                              |
| Generic UI interaction primitives                                       | [shadcn](../../shadcn/README.md)                      |
| Route error boundaries and navigation                                   | Routes                                                |

<a id="現有具名入口"></a>

## Existing Named Entry Points

- [ReadFailure](feedback-read-failure.view.tsx) presents read failures and a retry button. Callers format public messages with failureText and supply the text and reread function, retaining query identity, page selection, cancellation, and retry policies. Screens that only observe results or require page switching compose their own controls.
- [feedback-failure-text.model.ts](feedback-failure-text.model.ts): `failureText(failure: unknown): string` formats error text. Response uses HTTP status and statusText; Error uses its string representation. Known public statuses display translated text and the original code; unknown statuses retain the original code. Other values use their string representation. This function is neither a business error classifier nor a sensitive information sanitizer; callers must ensure inputs and presented content are public.
- When an error may contain internal diagnostics, use `publicFailureText(failure, fallback)`. Only known public statuses display translated text and codes; all other cases display the localized message supplied by the caller.
- There is currently no separate notification prompt service or global feedback state container; shared prompts are composed according to actual consumers and existing UI primitives, without building a framework in advance.

<a id="使用與驗收"></a>

## Usage and Acceptance

The source Operation determines the result; the Feature or Workflow manages interactions, caching, and recovery according to that result, while feedback handles only shared presentation. Page, Layout, and Widget compose named entry points without independently judging business success during feedback presentation. Acceptance covers success, rejection, and unconfirmed outcomes for actual consumers; privileged diagnostics, credentials, and non-public content must not appear in feedback.
