# line

- **MUST** Verify raw-body signatures before parsing Webhooks or translating Postbacks into named intents; deduplicate by destination and event ID. Persist events requiring reliable handling before successful response; diagnose batch failures and distinguish platform acceptance, explicit rejection and unconfirmed outcomes.
- **MUST** Verify ID Token audience on the server; map user IDs across Channels only within the same Provider; preserve the original LIFF destination page. Account checks membership; evaluate Webhook intake separately from group content collection authorization. [Governance contract](../../../../docs/design/line/group-message-policy.md)
- **MUST** Use each Channel's own credentials; separate MINI App notification Sessions from Messaging outbox. Follow the [LINE guide](../../../../docs/development/integrations/line/README.md) for development mode and secure tunnels.
- **SHOULD** Use Rich Menu for persistent official-account feature entry, MINI App Router for in-app navigation and MINI App Permanent Link for cross-interface page entry.
- **SHOULD** Use Flex Message for structured chat information, Quick Reply for simple options, Postback for structured operations and MINI App UI for complex operations.
- **MUST** Receive LINE platform events through Webhooks; execute business operations through source Operations.
- **SHOULD** Use Reply Message for immediate event replies, Push Message for asynchronous official-account notifications and Service Message for eligible MINI App service notifications.
- **MUST** Use corresponding LIFF capabilities for user-initiated sharing and native interactions; use backend Messaging API for official-account delivery.
- **MUST** Obtain LINE identity in the frontend; verify it and establish trusted application identity in the backend.
- **MUST** Reuse existing Rich Menu publishing tools for creation, updates and publication.
