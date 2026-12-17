# LINE MINI App

- **MUST** After hydration and before rewriting the LIFF callback URL, initialize LIFF once per document for the first selected entry. Share initialization across concurrent calls and allow retry after failure. Keep the selected identity when hints disappear after navigation. A different explicit entry requires a new document.
- **MUST** Select LIFF ID and official URI from public entry configuration. Entry hints control initialization only, not server identity or authorization evidence.
- **MUST** Distinguish external-browser pending login, expired LINE Client session and obtained ID Token states.
- **MUST** Bind Service Message Sessions to verified subjects. Check expiry and remaining count, exclude concurrent claims with conditional writes and keep notification tokens out of public results. Update Sessions from platform responses. Distinguish explicit rejection from unconfirmed delivery and never automatically resend unconfirmed notifications.
- **MUST** Verify applicable login, rejection, concurrency and failure semantics when changing entry points, identity exchange or notification Sessions.
