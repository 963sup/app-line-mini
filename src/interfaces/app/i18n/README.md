<a id="語言呈現i18n"></a>

# Localization (i18n)

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Present according to the actual selected locale; do not manually edit generated files.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["i18n"]
    Root --> N1["i18n-locale.model.ts · Device / Account / LINE Locale"]
    Root --> N2["i18n-formatting.model.ts · Dates, times, numbers, and currencies"]
    Root --> N3["generated/ · Compiled translation artifacts"]
```

[Current Architecture · Responsibility and Acceptance Matrix](../../../../docs/development/architecture.md#職責與驗收矩陣)

- messages/{locale}.json → Paraglide JS; project.inlang configuration → Paraglide JS; Paraglide JS → Vite generates runtime code.
- Paraglide JS → pnpm i18n:compile independently generates types; Vite generates runtime code → Artifacts are not committed; pnpm i18n:compile independently generates types → Artifacts are not committed.

Packages and plugins are pinned by the pnpm lockfile; compilation does not execute unpinned code from a CDN.

- Locales: `zh-TW` (Traditional Chinese interface; retain technical identifiers and user-defined names unchanged), `en`. For unauthenticated users, use Cookie → browser preference → default; after personal authentication, a saved Account preference takes precedence over the device. If the account has no preference, use a supported LINE language hint after actual LINE SDK login when no manual selection exists. Flows with an existing Firebase Session do not initialize LIFF solely to obtain a language; explicit LINE entry points or callback parameters still require LIFF initialization first.
- Manual selection uses the account menu, retains the URL and Query, and reloads; first persist through the signed-in user's Account operation to the existing Firestore users document, then update the Cookie. Session rereads on login or focus synchronize across devices. Do not backfill unset preferences or use Redis.
- Server Entry uses Paraglide Middleware to isolate request languages; the static SPA shell synchronizes HTML lang after hydration. Firebase Auth sets languageCode in the existing login flow.
- Presentation covers static copy, field labels, and some dynamic states in major capabilities including Mini App, Repository, Issue, Project, Finance, Points, Content, and notifications. New copy uses typed message keys, retaining existing status codes, operation IDs, resource names, and user content.
- `i18n-formatting.model.ts` uses native Intl, resolving the locale at presentation time and preserving existing date boundaries, time zones, currencies, and monetary units. `failureText` translates only known public operation statuses and retains original codes; other errors preserve original diagnostics.
- Inline Chinese JSX copy, common form validation, and navigation labels are integrated. Pure tests check inline Chinese JSX copy, display attributes, and Valibot messages; they do not check every indirect string, English product term, user content, external service copy, or internal diagnostic.
- LINE private-message and daily summaries use the same JSON resources and explicit recipient locales; daily deliveries store the locale upon enqueueing, and manual summary retries reuse the original locale after the first fingerprint is fixed. Legacy jobs without the field retain zh-TW. Group Issue closure pushes use bilingual titles; other group commands, Bot responses, and inherently Chinese Rich Menu assets are not claimed to be internationalized. Real-device acceptance still requires the LINE development environment.
- Acceptance: `pnpm check:dependencies`, `pnpm typecheck`, `pnpm build`, and manual artifact inspection; browser cases verify language switching, reload, and URL preservation.

- The main sidebar, expanded Finance items, account menu, Breadcrumb, and Repository / Project / Organization secondary navigation use the same typed messages. All route keys, merge keys, and activation checks use fixed identifiers; never compare translated text to determine routes. Original shadcn components retain generic defaults, and Mini App explicitly supplies localized accessibility names. Bilingual browser acceptance requires the complete set of menu text, not merely switching HTML lang.
