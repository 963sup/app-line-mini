# HTTP ingress

- **MUST** Authenticate [cron](http-maintenance.server.ts) before provisioning resources. Return the existing no-store status and failure count.
- **MUST** Limit shared authentication to simultaneous verification of the same Request, credentials and verifier. Recheck Origin and source authorization for every invocation. Discard failed and completed reads.
