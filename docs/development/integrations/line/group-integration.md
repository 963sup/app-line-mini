<a id="line-群組能力接入"></a>

# Integrating LINE group capabilities

<a id="註冊能力與領域操作"></a>

## Registering capabilities and domain operations

1. Register a stable ID, display name, and resource type in the Account group capability registry. The [messaging Adapter](../../../../src/adapters/in/line/group-command.ts) parses LINE command text into commands for the source domain, such as `GroupCheckInIntent` in Repository. Resource availability follows source state and existing domain rules. [Capability registration](../../../../src/contexts/communication/channel/domain/group-binding/capabilities.ts) · [Settings resource resolution](../../../../src/bootstrap/operations/line-messaging/line-resource-scope.server.ts)
2. Wire source authorization and the Operation in Bootstrap, passing in the verified actor and resolved resource. The source use case manages state transitions and events. Complete cross-domain writes within the same TransactionScope. [Group interaction operations](../../../../src/bootstrap/operations/line-messaging/line-group-interaction.server.ts) · [Repository activity](../../../../src/bootstrap/operations/repository/activity.server.ts)
3. After the existing signature check, the webhook processes group messages that mention the bot. The interaction first checks the originating group’s binding and current permissions, then delegates execution to the source use case. Replay the same LINE event to test redelivery and verify the outcome against source data and interaction records. [Webhook composition](../../../../src/bootstrap/operations/line-messaging/line-webhook.server.ts) · [Group event parsing](../../../../src/adapters/in/line/group-events.ts)

<a id="組合設定介面"></a>

## Composing the settings UI

Each combination of group ID and full resource scope has a single [binding](../../../../src/contexts/communication/channel/domain/group-binding/resource-group.ts). The diagram shows logical relationships. The binding stores capabilities and their effective times.

<a id="diagram-01"></a>

```mermaid
erDiagram
    LINE_GROUP ||--o{ GROUP_BINDING : "group pairing"
    RESOURCE_SCOPE ||--o{ GROUP_BINDING : "resource pairing"
    GROUP_BINDING ||--o{ ENABLED_CAPABILITY : "enables"
    RESOURCE_SCOPE {
        string kind
        string id
    }
    GROUP_BINDING {
        string groupId
        string ownerId
        string revision
        string state
    }
    ENABLED_CAPABILITY {
        string capability
        number activatedAt
    }
```

On the resource Page, use `LineGroupNotifications` from the Interaction Feature and pass `resource={{ kind, id }}` and the current session’s `subject`. The same Feature handles group lists, forms, status, capability toggles, and cache partitioning. Partition the cache by actor and full Resource Scope. The server reassesses management permissions on every read and write.

`POST /api/line/group-notifications` uses the same settings entry point. Resource-based requests send `resource` and `action` along with `groupId`, `capability`, and `enabled` as applicable. Supported actions are `inspect`, `bind`, `remove`, `set-state`, and `set-capability`. The `inspect` action returns each pairing’s status and available capabilities. The original Repository notification request format still reads and writes the same binding through this endpoint.

[Feature entry point](../../../../src/app/features/interaction/index.ts) · [Input contract](../../../../src/contexts/communication/channel/contracts/operations/group-binding.input.ts) · [HTTP endpoint](../../../../src/routes/api/line/group-notifications/route.ts)

<a id="驗收"></a>

## Verification

> Historical procedure only. These test runners were removed. Preserve the scenarios below for isolated verification and record missing coverage.

```text
pnpm firebase:exec 'node --test tests/integration/line-group-interaction.test.ts tests/integration/line-group-notifications.test.ts tests/integration/webhook.test.ts'
pnpm firebase:exec 'pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts'
```

Follow the [user steps](#使用者操作) to verify attendance in an organization repository. Check-out must complete the same activity that check-in started.

To trace the [Resource.Human interaction receipt](../../../design/line/group/boundaries.md#root-collections-and-handover-conditions), inspect the `lineGroupInteractions` fields `eventId`, `subject`, `groupId`, `resource`, `capability`, `action`, and `result`. Look up the reply status in the LINE inbox using the same Firestore document ID. Both records are server-side data available through the Emulator UI or an authorized environment console.

For legacy development data with a single group document per Repository, recreate bindings under the project’s development data reset rules. Fresh emulator data is sufficient for verification. When deploying to a test Channel, follow the LINE guide to confirm the bot can join groups and run Webhook Verify. Then use a test group to verify actual message exchange on LINE.

[Resource and interaction design](../../../design/line/group/interaction.md) · [Interaction entry points and verification](../../../design/line/group/interaction.md#交互入口與驗收) · [LINE development on devices](README.md#真機開發) · [Firebase Emulator](../firebase.md#本機與驗收)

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
4. **Enable capabilities**. Set the toggles according to [capabilities and eligibility](../../../design/line/group/interaction.md#六種資源的綁定契約).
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

Enable “Issue closure notifications” in an eligible public, unarchived organization repository. Have an authorized actor open an Issue under Issues in that repository and click “Close Issue.” First verify the pending delivery record and pre-delivery recheck in the emulator. Then confirm receipt in a real group on a production or test Channel. [Issue operations](../../../../src/app/features/repository/issue/repository-issues.tsx) · [Delivery verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-notifications.test.ts)

The [group message governance contract](../../../design/line/group/message-policy.md) defines authorization, disclosure, purposes, and lifecycle checks for collecting group content. The current group settings panel manages only bindings and released capabilities.

Before adding a resource, check its type and source against the [binding contract for six resource types](../../../design/line/group/interaction.md#六種資源的綁定契約). Use a persistent ID. Read the Owner, creation generation, and management permissions within the settings transaction, then mount the shared settings component on the resource management page. The capability list may be empty. At minimum, test unauthorized reads and writes, identical IDs across types, resource recreation, and the existing Repository entry point.

<a id="project-接入驗收"></a>

### Project integration verification

The Project settings page now uses the shared panel. TypeScript, architecture boundary, and operation inventory checks passed. Isolated Firestore Emulator tests verified project management permissions, rejection of duplicate bindings, a single audit record per successful change, and invalidation of old pairings when a project is recreated with the same ID. All 13 tests covering group interactions, notifications, time windows, and group chat governance passed. The subsequent Chromium journey for all six resource types includes Project. The next section lists device checks. [Integration verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts)

<a id="瀏覽器驗收與真機範圍"></a>

### Browser verification and device coverage

Run the following journeys in an isolated working directory with the Firebase Emulator and LINE simulator.

> Historical procedure only. These test runners were removed. Preserve the scenarios below for isolated verification and record missing coverage.

```text
pnpm firebase:exec 'pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts -g "六種資源|Repository 設定啟用"'
```

On each of the six settings pages, bind the same synthetic group, reread the binding, disable it, reenable it, and unbind it. For User, end the user’s own session to verify loss of management rights. For the other five types, remove the active Owner in the emulator. To test invalidation, remove the source document or Team record, query and write through the actual settings endpoint, then restore the test data. All six types passed in Chromium, including rejection of actions from an already open page after permission revocation and removal of stale group lists. A separate Repository journey also passed in Chromium, covering enabling check-in and check-out, performing both actions, rereading activity, and unbinding.

**Pending LINE device checks**

- In the LINE mobile client, add the bot to a test group, mention it, retrieve the group ID, sign in through LIFF, and complete the binding.
- Verify how check-in, check-out, and Issue closure notifications appear on the device, which group receives them, and when.
- Remove the bot and add it again. Confirm that LINE delivers the leave event, invalidates the previous check, and requires a new check.
