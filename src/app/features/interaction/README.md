# Interaction Feature

[Current architecture · Responsibilities and verification matrix](../../../../docs/development/architecture.md#職責與驗收矩陣)

The public entry point loads LINE group integration on demand. The Page supplies the selected resource and current subject. Use the same HTTP configuration endpoint to query, bind, disable or unbind. Show only capabilities the server permits.

[index.ts](index.ts) · [Group binding](group-binding/line-group-notifications.tsx)

See [group capability integration](../../../../docs/development/integrations/line/group-integration.md) for page placement, form operations, configuration contracts, failure cases, and verification. Reuse the public Feature and same resource contract for a new resource page entry point.
