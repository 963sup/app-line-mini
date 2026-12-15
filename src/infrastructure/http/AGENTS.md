# http

- **MUST** Preserve deadlines and caller cancellation for external I/O. Bound untrusted bodies, streams and media; validate destination URLs, redirects, credentials, response shapes and identity caching.
- **MUST NOT** Implicitly retry requests with unconfirmed billing or write outcomes in HTTP helpers.

- **MUST** Execute raw provider HTTP attempts through the existing upstream boundary: one request, no implicit redirect or retry, a finite deadline combined with caller cancellation, and release discarded response bodies. Let the provider Adapter interpret status and validate the response; preserve cancellation and unconfirmed outcomes.
