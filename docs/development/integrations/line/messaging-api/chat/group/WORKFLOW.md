# Group Workflow

<a id="註冊能力與領域操作"></a>

## Registering capabilities and domain operations

1. Register a stable ID, display name, and resource type in the Account group capability registry. The [messaging Adapter](../../../../../../../src/adapters/in/line/line-group-command.adapter.ts) parses LINE command text into commands for the source domain, such as `GroupCheckInIntent` in Repository. Resource availability follows source state and existing domain rules. [Capability registration](../../../../../../../src/contexts/communication/domain/channel-group-binding-capabilities.model.ts) · [Settings resource resolution](../../../../../../../src/bootstrap/operations/line-messaging/line-messaging-line-resource-scope.server.ts)
2. Wire source authorization and the Operation in Bootstrap, passing in the verified actor and resolved resource. The source use case manages state transitions and events. Complete cross-domain writes within the same TransactionScope. [Group interaction operations](../../../../../../../src/bootstrap/operations/line-messaging/line-messaging-line-group-interaction.server.ts) · [Repository activity](../../../../../../../src/bootstrap/operations/repository/repository-activity.server.ts)
3. After the existing signature check, the webhook processes group messages that mention the bot. The interaction first checks the originating group’s binding and current permissions, then delegates execution to the source use case. Replay the same LINE event to test redelivery and verify the outcome against source data and interaction records. [Webhook composition](../../../../../../../src/bootstrap/operations/line-messaging/line-messaging-line-webhook.server.ts) · [Group event parsing](../../../../../../../src/adapters/in/line/line-group-events.adapter.ts)
   <a id="使用者操作"></a>

## User steps

1. **Prerequisites**. Complete 1:1 registration and MINI App login with the same LINE account. Enable group joining for the bot and webhooks on the test Channel, then add the bot to the group.
2. **Select a resource**. Open “LINE group integration” as shown below. General settings do not mount the group query. [Pages and tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts)

   | Resource           | Entry point                                                                                                      | Verified path                               |
   | ------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
   | Current User       | Profile → Settings → Integrations                                                                                | `/profile?tab=settings`                     |
   | Organization Owner | Account Settings → Integrations                                                                                  | `/organizations/<id>?section=settings`      |
   | Enterprise Owner   | Account Settings → Integrations                                                                                  | `/enterprises/<id>?section=settings`        |
   | Team               | Team Settings → Integrations under the parent account. Select enterprise teams from the enterprise’s Teams page. | `/organizations/<id>/teams/<slug>/settings` |
   | Project            | Settings → Integrations                                                                                          | —                                           |
   | Repository         | Settings → Groups to manage all pairings for the repository                                                      | Repository path plus `/settings`            |

   The UI encodes special characters in links.

3. **Bind the group**. Select the bot using LINE’s native mention feature and send “查詢群組 ID” (look up group ID). Within ten minutes, paste the returned ID into “LINE group ID” under the same account and click “Bind group.” Each resource pairing requires a fresh check. Expired or reused checks, mismatched accounts, and missing management permissions prevent binding.
4. **Enable capabilities**. Set the toggles according to [capabilities and eligibility](../../../../../../design/line/group/interaction.md#六種資源的綁定契約).
5. **Run and verify**. Mention the bot in the group using LINE’s native mention feature and enter “簽到” (check in) or “簽退” (check out). For multiple repositories, use “簽到 <Repository ID>” or “簽退 <Repository ID>”. For one eligible target, verify that the reply opens the MINI App and that the message alone creates no attendance record. Confirm location and submit in the app. Verify the accepted result under Automation → Attendance records (`/actions/activity`). Repeat with access revoked before submission. The app must refuse the write even if the earlier link is still available.
6. **Disable or unbind**. Disable a capability, toggle “Enable group,” or click “Unbind.” When the bot leaves, the panel displays “Bot has left the group.” Repeat verification after the bot rejoins.

In the settings API example, `resource` is the selected resource’s stable identifier. Make a same-origin request using the browser’s existing Firebase session and set `expectedSubject` to the current UID.

```json
{
  "action": "inspect",
  "resource": { "kind": "Repository", "id": "<Repository ID>" },
  "expectedSubject": "<Firebase UID>"
}
```

<a id="issue-關閉通知"></a>

### Issue closure notifications

<a id="diagram-02"></a>

```mermaid
sequenceDiagram
    participant R as Repository
    participant Q as Group dispatch
    participant W as LINE Worker
    participant G as LINE group
    R->>Q: IssueClosed
    Q->>Q: Check the source, group binding, and notification capability
    alt Ineligible
        Q->>Q: Skip queuing
    else Eligible
        Q->>Q: Save the pending delivery job
        W->>Q: Claim the job and recheck current eligibility
        alt Disabled, unbound, bot left, or source no longer eligible
            W->>W: Stop delivery
        else Still eligible
            W->>G: Send the closure notification
        end
    end
```

Enable “Issue closure notifications” in an eligible public, unarchived organization repository. Have an authorized actor open an Issue under Issues in that repository and click “Close Issue.” First verify the pending delivery record and pre-delivery recheck in the emulator. Then confirm receipt in a real group on a production or test Channel. [Issue operations](../../../../../../../src/app/features/repository/issue/repository-issues.view.tsx) · [Delivery verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-notifications.test.ts)

The [group message governance contract](../../../../../../design/line/group/message-policy.md) defines authorization, disclosure, purposes, and lifecycle checks for collecting group content. The current group settings panel manages only bindings and released capabilities.

Before adding a resource, check its type and source against the [binding contract for six resource types](../../../../../../design/line/group/interaction.md#六種資源的綁定契約). Use a persistent ID. Read the Owner, creation generation, and management permissions within the settings transaction, then mount the shared settings component on the resource management page. The capability list may be empty. At minimum, test unauthorized reads and writes, identical IDs across types, resource recreation, and the existing Repository entry point.
