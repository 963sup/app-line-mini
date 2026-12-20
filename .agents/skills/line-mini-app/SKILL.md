---
name: line-mini-app
description: 'Develop or test LINE MINI App launch, LIFF login, Messaging API webhook delivery and group interactions in app-line-mini.'
---

# line-mini-app

1. Read docs/development/integrations/line/README.md and src/infrastructure/integrations/line/AGENTS.md. Follow the LINE task references and capability index for the relevant SPEC, POLICIES, WORKFLOW, CHECKLIST and ORACLES. Identify the channel and SDK version from pnpm-lock.yaml. Check current LINE documentation for changed external contracts.
2. For launch and login use [LIFF Mock](../../../docs/development/integrations/line/liff.md#mock-workflow). Trace initialization, cancelled login, verified identity and application authorization separately. Never trust client profile fields as authorization.
3. For webhooks trace raw body signature verification before processing, channel selection, duplicate delivery and reply handling. Keep business decisions in the owning context. Distinguish reply from push and avoid retrying an uncertain send without a deduplication guarantee.
4. Use mocks/fixtures/fixtures-line-webhook.mock.ts and local mocks. Verify invalid signatures cause no side effect, duplicate delivery does not repeat a business write and group actions respect policy. Report local evidence and any real-device checks still needed. Do not send live messages during mock verification.
