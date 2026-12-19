# Group Checklist

<a id="驗收"></a>

## Verification

> Historical procedure only. These test runners were removed. Preserve the scenarios below for isolated verification and record missing coverage.

```text
pnpm firebase:exec 'node --test tests/integration/line-group-interaction.test.ts tests/integration/line-group-notifications.test.ts tests/integration/webhook.test.ts'
pnpm firebase:exec 'pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts'
```

Follow the [user steps](WORKFLOW.md#使用者操作) to verify attendance in an organization repository. Check-out must complete the same activity that check-in started.

To trace the [Resource.Human interaction receipt](../../../../../../design/line/group/boundaries.md#root-collections-and-handover-conditions), inspect the `lineGroupInteractions` fields `eventId`, `subject`, `groupId`, `resource`, `capability`, `action`, and `result`. Look up the reply status in the LINE inbox using the same Firestore document ID. Both records are server-side data available through the Emulator UI or an authorized environment console.

For legacy development data with a single group document per Repository, recreate bindings under the project’s development data reset rules. Fresh emulator data is sufficient for verification. When deploying to a test Channel, follow the LINE guide to confirm the bot can join groups and run Webhook Verify. Then use a test group to verify actual message exchange on LINE.

[Resource and interaction design](../../../../../../design/line/group/interaction.md) · [Interaction entry points and verification](../../../../../../design/line/group/interaction.md#交互入口與驗收) · [LINE development on devices](../../../README.md#真機開發) · [Firebase Emulator](../../../../firebase.md#本機與驗收)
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
