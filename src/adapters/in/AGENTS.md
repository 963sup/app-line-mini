# Driving Adapters

- **MUST** Validate origin and input for the channel, map trusted identity and intent, call the injected named operation and map results to protocol responses. Test rejection before dispatch. Authenticate [cron](maintenance.server.ts) before provisioning resources. Return the existing no-store status and failure count.
- **MUST NOT** Accept client identity claims as proof, access persistence, call delivery directly or issue grants.
