# Driving Adapters

- **MUST** Validate origin and input for the channel, map trusted identity and intent, call the injected named operation and map results to protocol responses. Test rejection before dispatch.
- **MUST NOT** Accept client identity claims as proof, access persistence, call delivery directly or issue grants.
