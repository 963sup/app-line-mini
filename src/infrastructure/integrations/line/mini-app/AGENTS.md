# LINE MINI App

- **MUST** Complete initialization after browser hydration and before rewriting the LIFF callback URL; share initialization across concurrent calls and allow retry after failure.
- **MUST** Select LIFF ID and official URI from public entry configuration. Entry hints control initialization only, not server identity or authorization evidence.
- **MUST** Distinguish external-browser pending login, expired LINE Client session and obtained ID Token states; preserve the original destination page.
- **MUST** Bind Service Message Sessions to verified subjects, check expiry and remaining count, and exclude concurrent claims through conditional writes. Keep notification tokens out of public results.
- **MUST** Update Sessions from platform responses; distinguish explicit rejection from unconfirmed delivery and do not automatically resend unconfirmed notifications.
- **MUST** Verify applicable login, rejection, concurrency and failure semantics when changing entry points, identity exchange or notification Sessions. [LINE guide](../../../../../docs/development/line.md)

- **MUST** Bind the singleton LIFF initialization to the first selected entry for the current document. Missing entry hints after navigation retain that identity; an explicit different entry requires a new document rather than reinitializing the same SDK instance.
