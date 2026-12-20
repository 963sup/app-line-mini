<a id="資源協作收件匣"></a>

# Resource collaboration inbox

[Current architecture · Internal Context components and cross-context collaboration](../../development/architecture.md#context-內部構件與跨域協作)

Repository owns Issues, Pull Requests, Discussions and their committed collaboration events. Personal inbox and LINE group delivery have separate lifecycles.

### Which action changed?

| User action                      | Source of truth                                                                        | Independent check                                                                                    |
| -------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Mark a collaboration thread Done | [Repository inbox](../../../src/contexts/collaboration/repository/model.md#收件者的通知串)           | The underlying Issue can remain open.                                                                |
| Read an announcement             | [IAM.Account receipt](../../../src/contexts/governance/iam/ports.md#個人提醒)                     | The source still decides whether the reader may see that revision.                                   |
| Confirm a group candidate        | [Resource.Intangible](../../../src/contexts/operations/resource/ports.md#群聊與證據)              | A read flag cannot confirm a candidate. Recheck the source version and reviewer before accepting it. |
| Deliver an Issue closure notice  | [Repository group delivery](../../../src/contexts/collaboration/repository/CONTEXT.md#line-群組通知) | A personal read receipt cannot authorize delivery to a group.                                        |

### Thread identity

- Thread key = recipient Firebase UID + Repository ID + source type + stable resource ID (Issue retains its original identifier).
- Operations use Thread ID, source reads use typed resource ID, and source facts are identified by event ID.

<a id="指派與個人狀態"></a>

## Assignment and personal state

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A{"Does the recipient already have this thread?"} -->|No| B["Create thread, unsaved by default"]
    A -->|Yes| C{"Still subscribed and event time at or after subscription start?"}
    C -->|No| D["Preserve version and personal state"]
    C -->|Yes| E{"Is the assignment version newer?"}
    E -->|No| D
    E -->|Yes| F["Update the version, keeping the saved flag and the later timestamp"]
    B --> G["Mark as unread and incomplete"]
    F --> G
```

[Assignments and mentions](../../../src/contexts/communication/domain/notification-inbox-thread.model.ts) compare versions separately. If a mention thread already exists, the first assignment must also check subscription and receipt start.

Manual toggles change only the specified flag. Inbox lists only items not marked done; undoing Done returns them without altering source state or assignment. Saved and Done may overlap, and both support unread filtering. [Domain model section 17](../platform/domain-model.md#17-通知訂閱與收件匣notification--inbox) · [GitHub notification contract](https://docs.github.com/en/rest/activity/notifications)

<a id="訂閱與分頁"></a>

### Subscription and pagination

Subscription determines eligibility for subsequent events and can be toggled in Inbox. Assignment may activate an individual resource subscription; opting out remains effective, and Watch alone does not automatically subscribe. [Events, policy, receipt windows and bounded delivery](../../../src/contexts/collaboration/repository/CONTEXT.md)

At most 40 threads per page; revalidate source permission for each page in the current transaction. When access is revoked or the source disappears, restrict names, details, counts, operations and navigation. The Cursor retains the Firestore query time and last visible Thread sort key; restart from the first page when the snapshot expires.

<a id="寫入後的查詢刷新"></a>

### Query refresh after writes

[Notification Query Keys](../../../src/app/features/repository/repository-query-keys.model.ts) invalidate by actual source. A successful Watch change revalidates only the target repository's Watch settings and the user's Watch overview, without rereading existing Threads or their counts. A successful Thread flag change revalidates the user's details; done also revalidates the repository's not-done count, subscribed also revalidates the resource subscription count, and read/saved change neither count. On write failure or uncertain outcomes, retain revalidation within the user's notification scope without inferring authorization from stale results. Account-level revocation still follows the existing cross-source purge flow. Other identities' caches are unaffected, and the existing refresher coalesces reads in the same batch.

<a id="iam-邀請"></a>

### IAM invitations

IAM owns invitation status and acceptance, without creating a Notification Thread or additional authorization. General Inbox lists pending invitations only; completed invitations are reread from the notification center's Invitations view. Named Repository invitations include source names only while initiator eligibility, resource generation and recipient are all currently valid; historical or invalid items retain stable identifiers. Shared links retain the preview-then-explicit-acceptance contract.

<a id="驗收依據"></a>

## Acceptance evidence

- [Domain tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/inbox/thread.test.ts) cover redelivery, reverse version order, flags and subscriptions.
- [Browser tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/mini-app-navigation.spec.ts) verify batch saving and marking assignment notifications done, then check status and source after reload and undoing Done.
- [Inbox transaction acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts) uses the Emulator to verify unread filtering, overlapping views, counts, source state, subscription toggles, concurrent updates, cross-recipient rejection, source disappearance and changes to sort order during pagination.
- [Collaboration delivery acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-collaboration-notifications.test.ts) covers cross-type identity, pagination, Watch, participation, review, redelivery and revocation.
- Select minimal sufficient checks using the [pnpm verification entry points](../../development/workflow/pnpm.md#驗收入口). Verify production indexes, read windows and source data before deployment. Historical acceptance does not establish that the current version passes.
