# Interaction Feature

[Current architecture · Responsibilities and verification matrix](../../../../docs/development/architecture.md#職責與驗收矩陣)

The public entry point loads LINE group integration on demand. The Page supplies the selected resource and current subject. Use the same HTTP configuration endpoint to query, bind, disable or unbind. Show only capabilities the server permits.

[index.ts](interaction-public.entry.ts) · [Group binding](group-binding/interaction-line-group-notifications.view.tsx)

See [group capability integration](../../../../docs/development/integrations/line/messaging-api/chat/group/README.md) for page placement, form operations, configuration contracts, failure cases, and verification. Reuse the public Feature and same resource contract for a new resource page entry point.

For an active Repository group, expand [AI group assistant](group-binding/interaction-group-assistant.view.tsx) to check status, authorize a new collection window, retry pending sources or revoke the current generation. [Setup and recovery](../../../../docs/development/integrations/line/conversation/WORKFLOW.md#啟用與停用) describe the prerequisites and impact of disabling collection.
