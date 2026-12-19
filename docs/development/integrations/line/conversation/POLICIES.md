# Conversation Policies

<a id="邊界與驗收"></a>

## Boundaries and verification

<a id="diagram-02"></a>

```mermaid
flowchart TD
  LINE --> Signed[Verify webhook signature]
  Signed --> Policy[Source authorization and collection policy]
  Policy --> Store[Conversation snapshot]
  Store --> Op[Manual summary operation]
  Op --> AI[AI Provider Port]
  AI --> Review[Recheck source citations, authorization, and version]
  Review --> Store
  Store --> Query[Authorized query]
  Query --> DM[Private LINE message]
```

Collect only text without mentions from allowlisted members, up to 1,000 characters per message and 100 messages per snapshot. Edits must match a collected source. Edits, deletions, and unsends invalidate earlier summaries. At capacity, eligible messages rotate out of the processing window. When all slots are reserved, new evidence enters history only. Use conversation-query with history.policyId and the returned before cursor to page through authorized sources. Automatic private summaries require the daily subscription authorization described below. Version checks prevent slow AI responses from overwriting newer data. Retry the original operation after a provider failure or version conflict. A LINE retry key derived from the event ID prevents duplicate private messages.

Resource.Intangible owns the Firestore `lineConversations` collection, keyed by bot and group IDs. Expiration immediately blocks reads and processing. Configured Firestore TTL removes data asynchronously. Invalid authorization or bindings immediately block reads and generation. The next event clears the invalid snapshot, or TTL removes it if no event arrives. The summary provider uses `store: false`. Verify external retention against the deployed OpenAI data handling settings. LINE manages messages already delivered to its platform.

> Historical procedure only. These test runners were removed. Preserve the scenarios below for isolated verification and record missing coverage.

```text
pnpm firebase:exec 'node --test tests/integration/line-conversation.test.ts tests/integration/webhook.test.ts'
node --test src/contexts/collaboration/repository/tests/domain/conversation/conversation.test.ts
```

Emulator tests verify replies using a substitute provider and LINE client. Verify actual LINE private messages, AI credentials, and physical deletion by Firestore TTL after deployment.

[Input contract](../../../../../src/contexts/resource/contracts/operations/conversation.input.ts) · [Summary use case](../../../../../src/contexts/resource/application/commands/intangible/conversation/summarize-conversation.ts) · [Data governance](../../../../design/line/group/message-policy.md)
