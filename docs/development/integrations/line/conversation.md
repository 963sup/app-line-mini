<a id="line-conversation-操作"></a>

# LINE Conversation operations

Conversation adopts group summaries, private delivery, and source citations from two reference projects. It maintains usage policies and snapshots and reuses Account bindings, Firebase persistence, and the LINE integration. [Private summary reference](https://github.com/kkdai/LINE-Bot-ChatSummarizer) · [Structured summaries and source citations reference](https://github.com/kiras0518/Line-Summary-Bot)

<a id="啟用與停用"></a>

## Enabling and disabling collection

Open **Repository → Settings → Groups → AI group assistant** under an active LINE binding. An unarchived organization repository and current management access are required. The panel checks the configured bot and reports whether an OpenAI key is present. A configured key alone cannot establish model availability or LINE delivery.

Choose **Test AI connection** before or after activation. Each click makes at most one billable request with a fixed arithmetic problem, the summary model and a 32-token output cap. No chat text, member IDs or user prompts are sent. The server resolves the bot and rechecks the active binding before reserving the group budget. This does not enable collection or test private delivery.

A correct structured answer verifies authentication, model access and sufficient quota for that request only. The check cannot read the remaining account balance. Distinguish a provider quota rejection from temporary rate limiting or an exhausted local daily budget. Unknown usage retains the small reservation. The authenticated `conversation-check-assistant` action requires the current `expectedSubject`, Repository resource and group ID.

1. Notify the group and obtain consent for each intended purpose. Enter the consenting LINE user IDs and the real notice record ID. To add yourself, select **Add my LINE ID** when your verified private LINE destination matches the bot. Sending “開啟本人通知” in a private chat changes personal notification preferences and can establish this link.
2. Choose 1–168 hours, extraction time zone and any authorized attachment options. Confirm consent and enable. Earlier messages are not backfilled.
3. Send new plain text from an authorized author without mentioning the bot. Check the snapshot count. The policy manager can then mention the bot with “群組摘要” and check private messages. Retry pending work if needed. A snapshot count includes attachments, which are excluded from ordinary summaries.
4. To replace settings, confirm deletion of the current snapshot, disable, obtain fresh authorization and enable again. A stale policy ID cannot revoke a newer generation.

The authenticated POST action `conversation-settings` accepts `resource`, `groupId` and the session guard `expectedSubject`. It resolves the bot on the server and returns aggregate status without message contents or an author list. Refresh after a conflict. If bot lookup fails, check the LINE channel before retrying.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["An Owner with management rights binds the bot’s group to an unarchived organization Repository"]
    A --> B["Explain the purpose, AI provider, whose text is involved, retention period, and revocation process"]
    B -->|Obtain explicit authorization| C["Enter each authorized purpose, member LINE user IDs, and notice or authorization record IDs"]
    C --> D["Set OPENAI_API_KEY on the server and POST to /api/line/group-notifications using the existing Firebase session"]
```

Follow the [group instructions](group-integration.md#使用者操作) to bind the group. Replace the identifiers in this example for text summaries and Q&A with actual values.

```json
{
  "action": "conversation-enable",
  "resource": { "kind": "Repository", "id": "<repository-id>" },
  "groupId": "C00000000000000000000000000000000",
  "destination": "U00000000000000000000000000000000",
  "membersNotifiedAndAuthorized": true,
  "notice": "Group notice and member authorization record ID",
  "retentionHours": 24,
  "authors": ["U11111111111111111111111111111111"]
}
```

The group ID comes from a signature-verified check. The webhook’s bot user ID is `destination`. The server trusts the resource administrator’s confirmation of notice and authorization. LINE events have no per-member consent field applicable to this feature. Only one collection policy can be active for a given bot and group at a time. Disable an active policy before replacing it. If the policy has expired or the old binding is invalid, a newly authorized binding can start a new generation directly. The transaction overwrites the original snapshot and derived data.

| `action`                        | Operation                                                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `conversation-enable`           | Open a fixed window of 1 to 168 hours. Collection starts on activation.                                                                                                                    |
| `conversation-disable`          | Supply the `policyId` from the query to remove that generation’s snapshot. A mismatch with the current generation returns 409. Reactivation requires new authorization and notice records. |
| `conversation-delete-message`   | Supply `messageId` to delete the content, retain a minimal marker, and invalidate the cached summary.                                                                                      |
| `conversation-summary`          | Manually generate an incremental summary and return structured topics with source IDs.                                                                                                     |
| `conversation-query`            | Return the policy ID, summary, collection and coverage counts, and, for media policies, each source’s processing status.                                                                   |
| `conversation-retry`            | An administrator supplies the current `policyId` to resume unfinished parsing and candidate processing.                                                                                    |
| `conversation-ask`              | Send `question` to query available evidence and receive an answer with source IDs.                                                                                                         |
| `conversation-confirm`          | Confirm a message explicitly submitted for review using `policyId`, `messageId`, and `sourceVersion`.                                                                                      |
| `conversation-review-candidate` | Use policyId, candidateId, revision, and decision to edit, reject, or confirm a candidate. A stale revision returns 409.                                                                   |
| `conversation-review-inbox`     | Read candidates still eligible for review and their source citations using the current session.                                                                                            |
| `conversation-tools`            | Read confirmed tool projections that remain accessible to the current session.                                                                                                             |

Inbox and tool queries use the verified identity to locate readable sources. The client sends `expectedSubject` to guard against account switches. Other group operations send `action`, `resource`, `groupId`, and `destination` along with their operation-specific fields. Alternatively, mention the bot in the LINE group using a native mention and enter “群組摘要” (group summary). The verified administrator receives the result privately. The group receives only the status. Private delivery may depend on whether the recipient is friends with the official account.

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
node --test src/contexts/repository/tests/domain/conversation/conversation.test.ts
```

Emulator tests verify replies using a substitute provider and LINE client. Verify actual LINE private messages, AI credentials, and physical deletion by Firestore TTL after deployment.

[Input contract](../../../../src/contexts/communication/channel/contracts/operations/conversation.input.ts) · [Summary use case](../../../../src/contexts/communication/channel/application/commands/conversation-services/conversation/summarize-conversation.ts) · [Data governance](../../../design/line/group/message-policy.md)

<a id="在通知收件匣確認群組事項"></a>

## Confirming group items in the notification inbox

Once collection is enabled, an author covered by the policy sends “待確認：核對日期” (pending confirmation — check the date) as plain text in the bound group without mentioning the bot. The policy administrator signs in to the MINI App, opens Notifications → Inbox → Group items awaiting confirmation, and clicks “Confirm.” The item leaves the pending list. Redelivery of the same event preserves the original decision. Once the source is unsent, its previous version can no longer be confirmed. The inbox reads pending items and source evidence from [Conversation](../../../../src/contexts/communication/channel/application/queries/conversation-services/conversation/read-conversation-projections.ts) and rechecks read eligibility against the current policy and [IAM.Account group binding](../../../../src/contexts/communication/channel/CONTEXT.md#渠道綁定與交互). It stores no separate copy of the notification body.

<a id="群組文字與已確認事項"></a>

## Group text and confirmed items

The home page shows a timeline of confirmed items. Navigation preserves the current account and team. Direct management of official items still depends on the repository the user selects on the action page and the current eligibility determined by the server. Resource.Intangible maintains confirmed dates and reminders. Project owns tasks, Repository.Content owns announcements and Resource.Financial owns reimbursements. Import chat history at `/chat-import`. Resource.Information keeps authorized originals and fixed revisions. The repository displays them under **Content → Files**. Each operation continues to use the source use case’s state, transactions, and existing events. Manage group bindings in account or repository settings. [Direct operation checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts)

Authors covered by the collection policy can use the following formats in the bound group. After confirmation in Notifications, the policy administrator can see confirmed items on the home timeline. Each page follows the source’s retention, editing, and unsend rules. Edits require reconfirmation. The calendar’s “Next 90 days” agenda lists confirmed items by date for 90 calendar days starting today in the device’s local time. Click again to return to the previously selected day. The timeline combines the five confirmed item types below, using the specified date when available and otherwise the message date.

| Example group message                                                           | Destination                                                      |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 待辦：核對報價 (task — check the quotation)                                     | Tasks                                                            |
| 行程：2026-12-15 材料驗收 (event — inspect and accept materials)                | Calendar and timeline                                            |
| 公告：集合地點改到二樓 (announcement — meeting point moved to the second floor) | Announcements                                                    |
| 提醒：2026-12-14 準備文件 (reminder — prepare documents)                        | Reminder list and calendar                                       |
| 報帳：TWD 180.50 車資 (expense — transportation)                                | Expense details. USD and whole amounts in JPY are also accepted. |

Reminders include dates and an open-item list. Policy administrators can separately subscribe to daily private messages. Expense reconciliation and historical backfill remain unimplemented. These text formats handle only sources explicitly submitted for review. Summaries use the existing group summary entry point.

Send “@機器人 問答：集合地點在哪裡？” (mention the bot and ask where to meet) to query available sources in the same group. Only the questioner receives a private answer with source IDs. Q&A uses the summary provider and the same checks before and after the transaction. Answers leave summaries intact. The chat import tool locally previews dates, times, nicknames, and multiline content from LINE TXT exports. Previewing neither treats nicknames as authorized authors nor writes group records.

If group notice and authorization cover attachment types and filenames, pass `collectAttachmentMetadata: true` when enabling the policy. The default collects text only. Images, voice messages, PDFs, and other file events from authorized authors can enter review and appear on the home timeline after confirmation. This path records only the attachment type and available filename. It follows the same unsend and retention rules without downloading attachments or sending them to AI.

To save original new attachments to **Content → Files**, the repository Owner must disclose that repository readers can download them, how official files are retained, which authors are authorized, and for how long. Use the same `conversation-enable` operation with `archiveAttachmentsToFiles: true` and confirm `membersNotifiedAndAuthorized: true`. The existing group binding, organization repository, authorized authors, and validity period determine eligibility. Only new LINE-hosted attachments within the Files limit of 4 MiB qualify. Unsending, revoking authorization, expiration, or unbinding blocks uncommitted imports. Content and repository permissions govern committed files.

<a id="自然語言候選"></a>

## Candidates extracted from natural language

After obtaining member authorization for AI extraction, intended uses, and source retention, extend the existing `conversation-enable` operation with `candidateTimeZone`, for example `Asia/Taipei`. Use an IANA time zone to interpret relative dates based on the day each message was sent. Configure the server with an OpenAI key that can access the Responses API.

Conversation first applies its collection policy to ordinary group chat. Open Notifications to inspect candidates and individual source citations. You can edit the type, title, date, and assignee. Saved changes still require confirmation. Rejected candidates leave the review queue. Confirmed items appear on the home timeline. Events with unknown dates do not occupy calendar dates. If a stale page receives HTTP 409, reload the latest candidate before proceeding.

Verification uses a dedicated synthetic group, an isolated Firebase Emulator, and the live OpenAI service. Supply a test key, then run the following command.

> Historical procedure only. These test runners were removed. Preserve the scenarios below for isolated verification and record missing coverage.

```text
LIVE_CONVERSATION_AI=1 pnpm firebase:exec "pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts -g '真實 OpenAI'"
```

The test submits greetings, a scheduled event, and a rescheduling message through a signed webhook. It checks human review, the calendar, and the timeline. Verify production LINE event delivery separately on a device.

For capacity regression, reproduce the archived scenario. It fills the group to its limit, reverses message order, and rereads all candidates to verify that byte references still resolve to the same messages. For production load, measure snapshot size per active group, transaction retries, model retries, and TTL deletion lag. See [group snapshot capacity and contention](../../../design/line/conversation/architecture.md#群組快照容量與競爭) for local measurements.

<a id="讓群組附件進入人工把關"></a>

## Sending group attachments for human review

1. In an organization repository, open Settings → Groups → LINE group integration, complete the binding, and verify that the group appears enabled. First obtain author authorization to retain originals, send them to OpenAI for parsing, and use them for human review. Disclose the retention period.
2. The policy administrator enables the policy through the existing authenticated group settings API. Extend the `conversation-enable` example above with `"processAttachmentContent": true` and `"candidateTimeZone": "Asia/Taipei"`. Enabling `collectAttachmentMetadata` alone only registers attachments for manual inspection. An existing active policy causes a conflict. Never disable a policy containing real messages for testing, because disabling deletes the snapshot.
3. Configure `LINE_CHANNEL_ACCESS_TOKEN` with Messaging API content read access, `LINE_CHANNEL_SECRET` for webhook signature verification, and `OPENAI_API_KEY` with access to Responses and audio transcription. Images and PDFs use `OPENAI_VISION_MODEL` (default `gpt-4.1-mini`), and audio uses `gpt-4o-mini-transcribe`. Enable Webhook redelivery on the LINE Developers Messaging API page so group events can be redelivered after transient failures. [Retrieving LINE content](https://developers.line.biz/en/reference/messaging-api/#get-content) · [Webhook redelivery](https://developers.line.biz/en/docs/messaging-api/receiving-messages/#webhook-redelivery)
4. An authorized author proposes an event in plain text in the same group, then sends an image with the date, a TXT file with the assignee, and a voice message correcting the date. Supported formats include PNG, JPEG, WebP, PDF, and voice recordings in WAV, MP3, and MP4 containers. Plain text attachments must be UTF-8 `.txt` files. Limit each download to 8 MiB and parsed output to 1,000 UTF-16 code units. Exclude oversized content in full so a truncated fragment cannot become a complete assignment.
5. Open Notifications → Inbox → Group items awaiting confirmation. Check the time, author, original text or parsed citation, and media message ID for each message. Edit if needed before confirming. Check the calendar or home timeline after confirmation. Unsending the voice message immediately invalidates the previous decision and requires another review of the remaining sources.
6. If nothing awaits review, call `conversation-query` as the same administrator. Policies with media processing enabled also return `media`. Look up the [processing status and retry conditions](#附件與候選重試) by ID. Check authorization, the binding, and the author list first. The service never downloads external URLs. Once the source is unsent or the policy becomes invalid, older model results cannot be committed. Use existing administrative operations to delete sources that cannot be parsed.

Use the live model command from the previous section for cross-source tests. Coverage includes redelivery after a transient download failure, concurrent voice messages, joint citations across four sources, manual corrections, repeated confirmation, calendar and timeline readback, reassessment after unsending, and PDF recognition. Tests supply only synthetic LINE source files. Separately verify member notice, media formats, and actual downloads and unsends within the retention period on a real device.

<a id="恢復待處理來源及查問附件"></a>

### Resuming pending sources and asking about attachments

The policy administrator uses the existing authenticated `POST /api/line/group-notifications` endpoint with the same `resource`, `groupId`, and `destination`.

1. Send `{"action":"conversation-query"}` to obtain the active policy’s `policyId`.
2. For transient media download or model failures, send `{"action":"conversation-retry","policyId":"UUID returned by the query"}`, wait for completion, and query the status again. Completed work does not regenerate candidates. Query again after expiration or a policy generation mismatch. In `media`, the status `excluded` indicates exclusion. You cannot force collection.

When member notice and authorization also cover administrators asking questions about parsed text, set `processAttachmentContent: true`, `candidateTimeZone`, and `includeMediaInAnswers: true` together in a new policy. The policy administrator can mention the bot in the group and enter “問答：辦公室為什麼關閉？” (Q&A — why is the office closed?) or send `conversation-ask` with `question` to the same HTTP endpoint. Compare the returned topic’s `sources` with the announcement attachment ID. After unsending the only attachment supporting the answer, repeat the question and verify that no answer is available. Q&A leaves the saved summary intact. Existing policies retain their original purposes.

<a id="每日摘要未結事項與結案"></a>

## Daily summaries, open items, and closure

The policy administrator must already have bound an organization Repository. The policy must cover the next 03:00 UTC boundary (for example, set a 48-hour duration). Notify members and obtain authorization for daily text summaries and private messages about open items. AI extraction from ordinary group chat also requires `candidateTimeZone`.

<a id="diagram-03"></a>

```mermaid
flowchart TD
    A[Author assigns work in the bound group] --> B[Administrator checks the original and confirms in Notifications → Inbox → Group items awaiting confirmation]
    B --> C["Home → Personal tasks → /tasks"]
    D[Reminder explicitly submitted for review] --> E["Reminders page /reminders"]
    C & E -->|Close| F[View closed items]
    F -->|Same version resubmitted| G[Preserve the original closure time]
```

<a id="每日私訊"></a>

### Daily private messages

On the reminders page, “Daily group summaries and reminders · Group ID” lists groups you manage with active policies. You can still manage them when there are no confirmed items or the last source has been unsent. Enter the LINE user ID linked to your account and the member authorization record, then click “Enable daily private messages.” The recipient must be the policy administrator and have a valid registration. “Cancel daily private messages” immediately invalidates pending deliveries.

- At 03:00 UTC, collect the preceding 24 hours of text for the digest. The first period starts when the subscription takes effect. The business day uses the candidate time zone, defaulting to UTC.
- The message lists the group, Repository, actual time window, AI summary, and source message IDs. Original conversation proposals appear only in the AI summary. A separate section lists up to five official open items or events for the day and the total count. Skip delivery when there is no text and no due or open item.
- Include undated tasks until closure, dated tasks and reminders when due or overdue, and events only on the day they occur. Recheck identity, authorization, binding, expiration, and sources before each delivery. Messages already delivered to LINE cannot be recalled.

<a id="操作契約"></a>

### Operation contracts

Reuse the authenticated `POST /api/line/group-notifications` endpoint with `resource`, `destination`, and `groupId`. Include `expectedSubject` when switching sessions.

- Use `conversation-tools` with `includeDigestGroups: true` to read your active policies. The reminders page loads settings for each group as needed.
- Use `conversation-digest-settings` to read `policyId`, the subscription `version`, and `nextAt`. Send `conversation-set-digest` with the ID, version, `recipient`, and `notice`. Set `recipient: null` to cancel. A stale version returns 409. Query again before deciding.
- Send `conversation-complete-item` with the `conversation-tools` result fields `origin`, `itemId`, `sourceVersion`, and `policyId`. Reject unconfirmed or invalid candidates and candidates from another resource.

<a id="部署與排程"></a>

### Deployment and scheduling

Deployment requires a valid `CRON_SECRET`, LINE push permissions, the corresponding linked LINE account, and OpenAI configuration. Deploy the existing Firestore indexes and TTL settings. The protected `GET /api/internal/retry-repository-events` endpoint uses `Authorization: Bearer <CRON_SECRET>`. Daily digest windows close at 03:00 UTC. Vercel Hobby temporarily uses the daily schedule `0 3 * * *` (triggered between 11:00 and 11:59 Taipei time). Once the plan supports higher frequencies, change the `vercel.json` file’s `schedule` back to `*/15 * * * *` to resume delivery and retries every 15 minutes. Each run processes up to 60 due periods and 20 LINE deliveries. Unprocessed periods retain their original cursors and can resume through the same scheduling endpoint within the period. Cron HTTP 200 indicates that the scan returned. Check `lineDeliveries.state` for that time slot and look for `accepted` to verify LINE acceptance. Neither account passwords nor query strings authorize this operation. Verify deployment and actual reachability of LINE friends separately.

> Historical procedure only. These test runners were removed. Preserve the scenarios below for isolated verification and record missing coverage.

```text
LIVE_CONVERSATION_AI=1 pnpm firebase:exec "pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts -g '每日群組摘要'"
```

<a id="診斷與重送"></a>

## Diagnostics and retries

If the digest delivery outcome is unclear, interpret the response using the original request fingerprint. “Pending verification” in the diagram represents the diagnostic stage.

<a id="diagram-04"></a>

```mermaid
stateDiagram-v2
    state "Lock the recipient and message fingerprint" as Prepared
    state "Request sent" as Sent
    state "Pending verification" as Unknown
    state "Recheck authorization and sources" as Check
    [*] --> Prepared
    Prepared --> Sent
    Sent --> accepted : Matching fingerprint with success or 409 and proof of acceptance
    Sent --> Unknown : No proof of acceptance yet
    Unknown --> Check : Prepare to retry
    Check --> unconfirmed : Content or eligibility changed
    Check --> Sent : Still eligible with matching fingerprint, retry per protocol
```

<a id="附件與候選重試"></a>

### Attachment and candidate retries

Under a given policy, each attachment authorized for parsing changes state according to the [source model](../../../../src/contexts/communication/channel/domain/conversation/conversation.ts). Old results cannot restore a source after it is unsent or the policy becomes invalid.

<a id="diagram-05"></a>

```mermaid
stateDiagram-v2
    state "Awaiting parsing (pending)" as P
    state "Skipped (excluded)" as X
    state "Needs investigation (blocked)" as B
    state "Parsed (ready)" as R
    [*] --> X : External source, known size violation, or unsupported filename
    [*] --> P : Passed attachment checks during collection
    P --> P : Transient failure, retain for retry
    P --> B : Missing credentials or service error requiring investigation
    B --> P : Administrator retries under the same policy
    P --> X : Empty, oversized, wrong format, or unavailable source
    P --> R : Valid parsed text passes transactional revalidation
```

After [processing leave events, unsends, and collection transactions in the same batch](../../../design/line/conversation/architecture.md#資料流與提交點), reply to any group ID checks first, then process sources by group.

<a id="diagram-06"></a>

```mermaid
flowchart TD
    C["Process the group’s initial pending attachments one by one under the original policy generation"]
    C -->|Transient download or parsing failure outside the transaction| D["Keep the failed source and continue with other attachments"]
    C -->|Attachments processed| E{"Pending sources and a candidate time zone?"}
    D -->|Remaining attachments processed| E
    E -->|Yes| F["Run inference outside the transaction and compare snapshot versions inside it"]
    F -->|First version mismatch| E
    F -->|Second version mismatch with extraction still pending| R["Retain pending sources and return a retryable failure"]
    F -->|Results saved or no sources awaiting extraction| G{"Any retryable failures?"}
    E -->|No| G
    G -->|Yes| R
    G -->|No| H["Finish processing this group’s sources"]
```

Each [processing run](../../../../src/contexts/communication/channel/application/commands/conversation-services/conversation/process-conversation-sources.ts) allows up to two candidate inference attempts. Discard results on a version mismatch. Later sources continue through their own events. Both platform redelivery and administrator retries recheck current authorization. For `media`, the `blocked` state includes a safe HTTP status or a missing-credential marker. Retain unknown HTTP 400 errors for investigation. After correcting the configuration, the policy administrator can [retry](#恢復待處理來源及查問附件).

<a id="停用與回執"></a>

### Disabling collection and checking receipts

Disabling Conversation deletes the snapshot and writes `lineConversationRevocations/{policyId}` in the same transaction. Authorized operators can look up the actor, commit time, and outcome by policy ID. Redelivery preserves the first record. Receipts omit bodies, filenames, group content, and source quotations.

For manual commands, `inline-attempted` means the system prepared to send the message and has no proof of acceptance yet.
