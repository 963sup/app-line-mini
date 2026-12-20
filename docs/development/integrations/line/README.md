# LINE

The Messaging API handles webhooks, replies, push messages, and Rich Menus. LINE Login verifies LINE identities, and LIFF launches the MINI App. See `../../../../src/infrastructure/integrations/line/AGENTS.md` for platform and Channel responsibilities. Check the [lockfile](../../../../pnpm-lock.yaml) for the versions of `@line/bot-sdk`, `@line/liff`, and `@line/liff-mock` when consulting the SDKs. Refer to LINE platform documentation for remote webhook, token, and Rich Menu contracts.

## Task references

For capability-specific work, open [Messaging API](messaging-api/README.md), [Conversation](conversation/README.md), or [LIFF and MINI App](liff/README.md) and follow its document index.

- [SPEC](SPEC.md): interaction vocabulary, platform capability and entry selection.
- [POLICIES](POLICIES.md): selection and trust boundaries.
- [WORKFLOW](WORKFLOW.md): design a named LINE command or interaction.
- [CHECKLIST](CHECKLIST.md): applicable acceptance evidence.
- [ORACLES](ORACLES.md): existing behavioral evidence and candidate gaps.

[Group interaction design](../../../design/line/group/interaction.md) · [Group capabilities and UI integration](messaging-api/chat/group/README.md)

<a id="本機開發"></a>

## Local development

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Firebase["Run pnpm dev:firebase in terminal 1"] --> Simulator["Run pnpm dev:simulator in terminal 2"]
    Simulator --> Env["Set the same service addresses in each terminal"]
    Env --> Seed["Seed test accounts with pnpm dev:seed"]
    Seed --> Vite["Open the local page with pnpm dev:vite"]
    Vite --> Login["Sign in with LIFF Mock"]
    Seed -->|Chat, replies, or dispatch| Worker["Run pnpm dev:worker in another terminal"]
    Worker --> Chat["Verify incoming and outgoing messages"]
    Simulator --> Chat
```

Apply the following settings separately in the seed, Vite, and Worker terminals. Use the simulator port shown in the terminal output.

```sh
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
export LINE_MOCK_PLATFORM_URL='http://127.0.0.1:<port>'
```

[LIFF Mock test identities](liff/mock/README.md)

To reuse exported emulator data, run the Firebase CLI with `pnpm dev:firebase --import .data/firebase/workspace --export-on-exit .data/firebase/workspace`. For the first export, only `--export-on-exit .data/firebase/workspace` is needed.

<a id="真機開發"></a>

## Development on physical devices

Prepare `.env.line-development` using [.env.example](../../../../.env.example). Use test LINE Channels under the same Provider and a separate Firebase development project. Route traffic to the local LINE_WORKSPACE_PORT through `.data/cloudflared.yml`. Protect pages and HMR, exposing only the signature-verified webhook to LINE. Check the local `cloudflared --version` because the pnpm lockfile does not cover this system tool. Run `pnpm dev:vite --real`, `pnpm dev:worker --real`, and `pnpm dev:tunnel` in separate terminals. Use Webhook Verify in the Console and a test phone to verify HTTPS routing, LIFF login, and deep links. Send webhook test events to verify signatures, deduplication on redelivery, and reply or dispatch results. Depending on where the failure occurs, check the Channel, LINE API, job wiring, or Firebase identity.

<a id="line-人工審核試點"></a>

### LINE manual review pilot

Follow the device development process above. In the same `.env.line-development` file, set `LINE_DEV_BOT_USER_ID`, `LINE_DEV_REVIEW_OWNER` (applicant), and `LINE_DEV_REVIEWER` (reviewer) to three distinct LINE user IDs on the test Channel. Both dedicated test accounts must be able to receive private messages from the official account. Restart Vite and the Worker after configuration changes. The pilot is disabled if any role is missing or the environment is production. Use only synthetic enterprises and isolated test data.

1. The applicant sends “申請開通” (request activation) privately and receives a pending-review reply.
2. The reviewer taps YES in the push message to approve or NO to indicate a name mismatch. The applicant receives the result and can submit a new case if rejected.
3. Either party can send “查詢進度” (check progress) privately to retrieve the latest result. An approved version cannot be resubmitted. Changing pilot accounts switches the data scope without transferring cases.

Verify the webhook handler and Worker with the local LINE simulator and Firebase Emulator. Keep the pilot disconnected from the live platform. Disable the pilot after testing. An administrator must still clean up cases, receipts, and delivery records in the development project under the test data rules.

## Rich Menu

The [proposed unified contract and entry points](../../../design/line/rich-menu.md) describe shared validation, compilation, image generation, publishing, and verification rules. This guide covers current operations and business entry points still under development.

Management, [rendering, and publishing](#rich-menu-本機產物及發布) share a CLI. Compare browser exports with CLI output and verify the published tap areas and URIs. Read back the target Channel to confirm production state.

[Development launcher](../../../../scripts/dev/dev-line.tool.ts) · `../../../../src/infrastructure/integrations/line/AGENTS.md` · [Rich Menu CLI](../../../../scripts/line/line-rich-menu.tool.ts) · [Publishing workflow](../../../../.github/workflows/rich-menu.yml) · [Messaging API](https://developers.line.biz/en/reference/messaging-api/) · [LINE Login](https://developers.line.biz/en/reference/line-login/) · [MINI App](https://developers.line.biz/en/docs/line-mini-app/) · [cloudflared commands](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/tunnel-useful-commands/)

<a id="line-操作入口"></a>

## LINE entry points

| Capability       | Entry point and procedure                                                                                                                                                     | Outcome and verification                                                                                                                                                                                                                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1:1 registration | Open a private chat with the official account, enter “註冊” (register), then provide a display name and public ID in order.                                                   | Account creates the LINE binding, account, and public ID together, then creates the Firebase Auth user. Registered users are prompted to open the MINI App. [Identity checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/firebase/line-identity.spec.ts) |
| MINI App         | Open the LIFF endpoint from the configured LINE URI, initialize LIFF, and complete the Firebase identity exchange.                                                            | Registered users obtain a session and return to their destination. Follow the on-screen prompts to retry a failed exchange. [Login journey (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/session.spec.ts)                                              |
| Group Chat       | Mention the bot using a native mention in the selected group and send a command.                                                                                              | Complete verification, binding, and capability configuration before use. [Group operations](messaging-api/chat/group/WORKFLOW.md#使用者操作)                                                                                                                                                                         |
| Webhook          | In the [LINE Developers Console](https://developers.line.biz/console/), set the Messaging API webhook to the HTTPS `/api/line/webhook` endpoint, enable it, and click Verify. | Verify the signature against the raw body before parsing. Trace test events by event ID. For a signature mismatch, check the Messaging Channel secret first. [Webhook checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/webhook.test.ts)    |
| Rich Menu        | Open `/rich-menu` in the MINI App to edit and export. Render versioned settings using the CLI described here.                                                                 | URI cells open URLs, text cells send messages, and switch cells change menus. After export, the publishing workflow updates the target Channel. [Browser checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/rich-menu.spec.ts)                   |
| Flex Message     | The Flex builder and transport are available. The builder supports an optional URI. Integration with product commands or an editor is still pending.                          | SDK transport is testable. Existing webhook tests cover Flex delivery through the inbox and worker. [Webhook checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/webhook.test.ts)                                                             |

For local development, verify setting names against `.env.example`. [line.ts](../../../../src/environments/environment-line.config.ts) supplies all public LINE entry points. Messaging uses `LINE_CHANNEL_SECRET` for signature verification and `LINE_CHANNEL_ACCESS_TOKEN` for outbound calls. To match users across Channels, place the Messaging and MINI App Channels under the same Provider. [Environment variable template](../../../../.env.example) · [Official LINE Messaging specification](https://developers.line.biz/en/reference/messaging-api/) · [Official LINE MINI App guide](https://developers.line.biz/en/docs/line-mini-app/)

<a id="驗收缺口"></a>

### Verification gaps

For [group interaction](../../../design/line/group/interaction.md), deduplicate the verified text event by destination and webhook event ID. Commit the interaction receipt and pending reply together. With one eligible target the reply opens the MINI App. Only a separate location confirmation can request an Activity transition. A break command has its own source decision and never implies a check-out.

The [handler cases](../../../oracles/integration/line-operations.md#invariants) start with a supplied principal. Verify Webhook delivery, opening the app and location capture separately.

- Group check-in via Postback is still pending. The released entry point uses a text message that mentions the bot.
- Local tests for 1:1 confirmations, Flex messages, and Rich Menus cover content, wiring, or rendering. Taps on production devices, real group notifications, LIFF deep links, and deployed Channel wiring still require external verification.
- Google Maps location selection requires a browser test key and is verified separately from the LINE platform.

<a id="rich-menu-本機產物及發布"></a>

### Local Rich Menu artifacts and publishing

- `pnpm line:rich-menu render` renders the default Daily page from the same three-page source as `render-native`. The default outputs are `dist/rich-menu/menu.json`, `menu.svg`, and `menu.png`. Set `RICH_MENU_RENDER_DIR` to override the output directory.
- `pnpm line:rich-menu render-native` builds links from the public MINI App configuration and generates `dist/line-native-menu/manifest.json` along with images and definitions for each menu.
- In the browser editor, select a cell, update its content and action, click Export, then check the PNG and each cell’s tap area. Publishing is a separate process. Confirm the target Channel and authorization first.

<a id="從註冊到登入"></a>

### From registration to login

<a id="diagram-02"></a>

```mermaid
flowchart TD
  Chat[Enter the registration command in a LINE 1:1 chat] --> Quick[Display name and public ID]
  Quick --> Hook[Verify each signature and route private messages]
  Hook --> Account[Account registers or retrieves the Firebase UID]
  Entry[Rich Menu URI or MINI App link] --> LIFF[Initialize LIFF]
  LIFF --> Exchange[Server verifies LINE identity]
  Account --> Exchange
  Exchange --> Route[Firebase session and destination page]
```

If the private chat does not prompt for a display name, check the test official account and webhook toggle. If the app fails to open after registration, check the registered account, Login Channel, and LIFF ID, then identify the failing step in the browser login journey.

[1:1 registration wiring](../../../../src/bootstrap/operations/line-identity/line-identity-line-account-registration.server.ts) · [Firebase token exchange](../../../../src/bootstrap/operations/line-identity/line-identity-line-firebase-token.server.ts)

<a id="line-與-firestore-的交付流程"></a>

### LINE and Firestore delivery flow

Verify login immediately on each attempt without queuing. After hydration, LINE callbacks and named entry points start LIFF and load the login UI in parallel. On ordinary return visits, check Firebase first. An explicit logout prevents automatic login. If initialization fails, retry only the original entry point and preserve the callback URL until completion.

<a id="diagram-03"></a>

```mermaid
flowchart TD
    A[Verify webhook signature] --> B[Handle authorization changes such as leaving a group first]
    B -->|Schedulable commands| C[lineJobs deduplicates by recipient and event ID]
    D[Reliable push delivery] --> E[Source transaction writes lineDeliveries] -->|After commit| F[Call LINE]
```

The Worker processes commands, replies, and push messages separately. Immediate replies and conversation source processing can precede the webhook response. Retries reuse the recipient, content, and retry key. Acceptance alone does not indicate that the recipient has read the message. [Delivery implementation](../../../../src/infrastructure/persistence/messaging/messaging-line-outbox.server.ts)

<a id="公開入口與動態路由"></a>

### Public entry points and dynamic routing

See [application entry selection](SPEC.md#application-entries) before configuring endpoints.

The MINI App keeps its original route and serves as the default when there is no entry hint. In LINE Developers Console, set endpoints for Full, Tall, and Compact on their corresponding LINE Login Channels, appending `?lineEntry=full`, `?lineEntry=tall`, and `?lineEntry=compact` respectively. Internal resource paths are supported. Select the LIFF ID by entry point and generate the official URI with `miniAppUrl(entry)`.

<a id="diagram-04"></a>

```mermaid
flowchart TD
    A[LIFF initialization and session verification complete] -->|Signed in| B{Destination}
    B -->|Deep link or named path| C[Go directly to destination]
    B -->|Root path only| D["/home"]
    A -->|Unregistered| E[Show registration steps for the chat or referral]
```

For signed-in users, load the Shell only after resolving the root entry route. When reopening an official URI, preserve valid entry hints, application paths, query parameters, and noncredential fragments. Exclude old OAuth credentials and LIFF protocol parameters.

Public entry hints control only browser initialization. During token exchange, LINE servers verify the audience against trusted MINI App or Login Channels. Account lookup uses the Login Channel as the namespace for Firebase UID mappings. During deployment verification, confirm that existing account records use that Channel and check LINE user mappings for all four entry points under the same Provider. Keep credentials in the server environment.

Use an existing Login binding and Repository to verify that all four entry points resolve to the same Firebase UID and management rights. If the same LINE subject already has different UIDs at two entry points, stop login and registration and retain both records for investigation. Verify ownership separately for user identities across Providers. [Firebase identity checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/firebase/line-identity.spec.ts)

<a id="三頁原生選單"></a>

### Three-page native menu

The `workspaceMenuPages()` function in [grid.ts](../../../../src/infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts) defines the native menu. The editor, preview, PNG export, and `render-native` share `nativeMenus()` and `nativeArtwork()`.

- The editor creates three-page drafts. Existing local single-page drafts can still be edited and exported under Legacy draft. They never initialize the default menu. Publishing does not read browser drafts.
- The expanded menu measures 2500 × 1686. From top to bottom, it contains 320 px tabs, two rows of 523 px each, and a 320 px footer. Each page has six items. The three aliases are `workspace-menu-main`, `workspace-menu-daily`, and `workspace-menu-requests`, respectively.
- The Daily page opens by default. All three pages set `selected: true`. The entire bottom row opens the MINI App. LINE’s native chat bar toggle collapses the menu.

<a id="18-個按鈕的驗收對照"></a>

#### Verification matrix for all 18 buttons

Number each page’s cells 1–6 from left to right, top row first, excluding the tabs and bottom row. All 18 cells use URI Actions with paths appended to `miniAppUrl()`. After login, the MINI App session identifies the user. Opening, returning, and refreshing never submit business operations. The table lists navigation targets or [source operations](../../operations.md) invoked only after user confirmation. The source must recheck permissions. Rejection must produce no new business result.

| Position and intent                | URI path                                 | Target or operation                                                               | Identity and rejection criteria                                                                        | Readback                                                            | Tests                                   |
| ---------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | --------------------------------------- |
| Business 1 — Progress              | `/dashboard`                             | Personal dashboard                                                                | Current user only. Exclude inaccessible work.                                                          | Open Issues assigned to me and unread notifications                 | Navigation                              |
| Business 2 — Issues                | `/browse/issues`                         | Global Issue list                                                                 | Repository readers. Exclude items after revocation.                                                    | Titles and Issue detail links                                       | Navigation, lists                       |
| Business 3 — Appointments          | `/quick/appointment`                     | `repository.appointment.create` / `cancel`                                        | Current user must have task management rights. Skip execution after revocation or a generation change. | Cancellation leaves no task. Exactly one task is created when due.  | Shortcuts, appointments                 |
| Business 4 — Projects              | `/browse/projects`                       | Global project list                                                               | Project readers. Hide unauthorized projects.                                                           | Visible projects and source links                                   | Navigation, lists                       |
| Business 5 — Discussions           | `/browse/discussions`                    | Global discussion list                                                            | Repository readers. Exclude items after revocation.                                                    | Titles and discussion detail links                                  | Navigation, lists                       |
| Business 6 — Schedule              | `/calendar`                              | Upcoming agenda and Project dates                                                 | Filter by source read access.                                                                          | Dates, cross-month ordering, and project cycles                     | Navigation, collaboration, conversation |
| Daily 1 — Check in                 | `/quick/participation?action=check-in`   | `repository.activity.checkIn`                                                     | Eligible work for the current user. Reject an existing active session.                                 | My active session and check-in time                                 | Shortcuts, activity                     |
| Daily 2 — Movement                 | `/quick/participation?action=movement`   | `resource.human.startMovement` / `endMovement`                                    | Current user’s work. Reject duplicate starts or mismatched ends.                                       | Start and end of my movement interval                               | Shortcuts, staffing                     |
| Daily 3 — Check out                | `/quick/participation?action=check-out`  | `repository.activity.checkOut`                                                    | Current user’s active session. Reject missing matches or generation mismatches.                        | Check-out time in my activity record                                | Shortcuts, activity                     |
| Daily 4 — Tasks                    | `/tasks`                                 | Project tasks and confirmed work                                                  | Source readers. Exclude unauthorized items.                                                            | Work titles and statuses                                            | Navigation, collaboration, conversation |
| Daily 5 — Break                    | `/quick/participation?action=break`      | `resource.human.startBreak` / `endBreak`                                          | Current user’s work. Reject duplicate starts or mismatched ends.                                       | Start and end of my break interval                                  | Shortcuts, staffing                     |
| Daily 6 — Report                   | `/quick/report`                          | Select a repository, then invoke `repository.issue.create`                        | Requires creation rights. Reject after archival or revocation.                                         | Open the new Issue by number and verify its title                   | Shortcuts                               |
| Services 1 — Leave                 | `/quick/participation?action=leave`      | `resource.human.requestLeave`                                                     | Eligible organization repositories for the current user. Exclude personal repositories.                | My request and review status                                        | Shortcuts, staffing                     |
| Services 2 — Announcements         | `/feed`                                  | `content.announcement.list`                                                       | Personal or organization repository readers. Exclude summary-only access.                              | Published body and time. Retry on failure.                          | Navigation                              |
| Services 3 — Approvals             | `/quick/participation?action=review`     | Approve or reject staffing requests, with a separate link to `/finance/approvals` | Organization repository administrators. Prohibit self-review and duplicate decisions.                  | Remove from pending items. Applicant reopens to see the decision.   | Shortcuts, staffing                     |
| Services 4 — Attendance correction | `/quick/participation?action=correction` | `resource.human.correctParticipation`                                             | Eligible organization repositories for the current user. Exclude personal repositories.                | My request and review status                                        | Shortcuts, staffing                     |
| Services 5 — Expenses              | `/finance/applications`                  | My payment claims, expense applications, and additional supporting documents      | Current user files according to source eligibility. Reject after revocation.                           | My history and pending status after submitting supporting documents | Finance, conversation                   |
| Services 6 — Profile               | `/profile`                               | Personal profile                                                                  | Signed-in account only                                                                                 | Current user profile                                                | Account                                 |

[Staffing rules](../../../../src/contexts/operations/resource/README.md#spec-第一版操作政策) allow movement and break intervals to be paired independently. Neither requires prior check-in. [One-time appointments](../../../../src/contexts/collaboration/repository/domain/actions/README.md) use the existing daily scan at 03:00 UTC. The specified time is the earliest allowed execution time.

<a id="驗收證據與缺口"></a>

#### Verification evidence and gaps

- [Publishing contract tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/rich-menu-publish.test.ts) check panel coordinates, tap areas in LINE requests, labels, complete URIs, and routes for each cell. [Shortcut journeys (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/quick-menu.spec.ts) use production paths in isolation to verify URLs, titles, and browser back navigation for each cell. The Knowledge entry also tests repository selection and Wiki access. For reports and appointments, start without a selected repository, select one, refresh, then go back. Verify that no Issue or appointment was created.
- Browser and journey tests cover [navigation (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/mini-app-navigation.spec.ts), [Wiki (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repositories.spec.ts), [collaboration (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/project-collaboration.spec.ts), [conversation (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts), and [finance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/finance-points.spec.ts).
- Source transaction tests cover [lists (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/global-resource-pages.test.ts), [activity (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts), [staffing (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/human.test.ts), [appointments (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/appointment.test.ts), and [finance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-disbursement.test.ts). When resubmitting the same request, verify that exactly one persisted result exists. Check that rejection creates no new result.
- For [reports (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/quick-menu.spec.ts) and [expenses (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts), start from a menu URL without a work account, select a repository, submit, then resend the original request through the actual HTTP endpoint. It should return the same result. Reusing the identifier with a different title or amount should fail. Reread the list to verify that only the original record exists.
- Each cell still needs to be opened and exited in LINE on a physical device. Check the destination and parameters before and after login. If a shortcut page cannot return to LINE, it should fall back to `/home`.

For unavailable features in custom drafts, a LINE Message Action can still send “功能名稱尚未開放” (feature not yet available). The existing immediate reply flow for signature-verified webhooks returns the same status and an announcement prompt using the existing intake and reply mechanisms. These actions perform no business writes.

Compare the rendered menu with the intended grid and links locally. Both the Traditional Chinese and English editors verify the same native Chinese LINE assets and exports. The [GitHub publishing contract](../../../../.github/README.md#公開入口) blocks publication pending acceptance checks. Compare native inputs with the last successful publication in the latest 50 successful runs. Without that baseline, compare the entire push and skip manual retries. Require a successful manual Vercel deployment for the same work SHA before LINE writes. Keep the production environment, Alias/Default readback, and safe cleanup procedures. Verify production Channel results and menu switching on a LINE device independently.

<a id="rich-menu-簽到簽退快捷入口"></a>

### Rich Menu check-in and check-out shortcuts

<a id="rich-menu-participation-entry"></a>

The versioned source uses shortcut URIs. Production Channel publishing and device verification require separate authorization. The [Resource PRD](../../../../src/contexts/operations/resource/PRD.md#rich-menu-participation-journey) defines the business journey. [Resource DESIGN](../../../../src/contexts/operations/resource/DESIGN.md#quick-participation-design) governs authorization, pairing, receipts, and notification transactions.

Continue using `miniAppUrl()` to generate Permanent Links. Allow only known actions. Never submit from a Router loader, during initialization, on return, or on refresh. Native Message Actions and Postback Actions do not automatically obtain GPS coordinates. Keep a single set of rules without adding separate private-chat attendance rules. Preserve the existing group text attendance contract, three page aliases, tap areas, and default page.

<a id="結果回傳callback-體驗"></a>

#### Returning results to users

A Rich Menu URI opens the MINI App without waiting for an RPC return value. Once the source confirms success, the shortcut page displays the result and offers links back to LINE and to the user’s own records. Registered users can send “開啟本人通知” (enable personal notifications) in a private chat with the official account to receive successful shortcut check-in and check-out results through the existing Outbox and Worker. Sending “關閉本人通知” (disable personal notifications) or unfollowing stops future deliveries. Other business result notifications are still pending integration.
Send 通知設定 privately for the Flex controls. LINE remains the existing choice until a user explicitly selects a [paired Telegram chat](../../../../src/infrastructure/integrations/telegram/README.md). Never link or disclose a personal result in a group. Existing Rich Menu aliases and shortcut URIs remain unchanged.

1. Confirm the action → call the existing Activity RPC → commit the source transaction and save the personal notification event job → return the business result and reread the session for verification.
2. Show the source-confirmed success and the work involved. Link to personal records so the user can check the time and status. Before submission, allow cancellation and return to LINE. Check `liff.isInClient()` before using `liff.closeWindow()` in LINE. In an external browser, the return action leads to the home page. Before enabling automatic closure, ensure users can see the success result and retrieve it later. Verify behavior across LINE versions and when resuming recently used services. The first version uses an explicit “Return to LINE” action.
3. For personal shortcut attendance notifications, the existing LINE Worker sends the result privately using a fixed retry key. Messages can use text or Flex with an authorized deep link. Exclude GPS coordinates, other people’s information, credentials, and private identifiers. Resolve recipients through verified Account bindings under the same Provider. Apply current eligibility, notification policy, friendship or push eligibility, and quota rules. LINE API acceptance alone establishes neither delivery nor read status. Closing the page does not wait for external notification confirmation. Notification failure must never cause duplicate attendance submissions.

| Platform capability   | Project decision                                                                                                                                                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liff.closeWindow()`  | Closes LIFF without returning a business callback value. Behavior in external browsers is not guaranteed.                                                                                                                                 |
| `liff.sendMessages()` | Sends messages as the user. Requires a supported launch context and chat_message.write. Never use it as authoritative success notification or to trigger a second attendance submission.                                                  |
| Messaging API Push    | The official account sends the user’s own result through the existing reliable Outbox, Worker, and retry key.                                                                                                                             |
| Service Message       | An alternative for verified MINI Apps requiring a suitable template and token. In Taiwan, messages appear in the LINE MINI App notification chat, so this option does not return results to the original official account’s private chat. |
| Webhook / Postback    | Receives LINE platform events without returning values from URI pages. The existing group contract remains unchanged.                                                                                                                     |

Official contracts (checked 2026-12-17) — [Permanent Link](https://developers.line.biz/en/docs/line-mini-app/develop/permanent-links/) · [LIFF closeWindow](https://developers.line.biz/en/reference/liff/#close-window) · [sendMessages](https://developers.line.biz/en/reference/liff/#send-messages) · [LIFF closing behavior](https://developers.line.biz/en/docs/liff/developing-liff-apps/#behavior-when-closing-the-liff-app) · [Push](https://developers.line.biz/en/reference/messaging-api/#send-push-message) · [Retry contract](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/) · [Service Message](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/)

<a id="開發順序與驗收入口"></a>

#### Development sequence and verification entry points

| Stage                          | Implementation references                                                                                                                                                                                                                                                                                                   | Completion criteria                                                                                                                                                                                                                                                                                                                   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Source contracts            | [Human query](../../../../src/contexts/operations/application/workforce-active-participation.query.ts), [Activity contract](../../../../src/contexts/collaboration/contracts/repository-activity-repository-activity.contract.ts)                                                                                                  | Named contracts cover the user’s active session, candidate work, and exact result reconciliation. Rejection, isolation, and transaction tests pass.                                                                                                                                                                                   |
| 2. Shortcut UI                 | Existing [check-in buttons](../../../../src/app/features/repository/actions/repository-check-in-buttons.view.tsx) and [Activity RPC](../../../../src/routes/functions/repository/activity/repository-activity.functions.ts), [shortcut page](../../../../src/app/pages/quick/quick-participation.route.tsx), and native virtual routes | Share geolocation, requestId, commands, and queries. Cover deep links, login, confirmation, cancellation, reopening, and error recovery.                                                                                                                                                                                              |
| 3. Notifications               | [LINE Outbox](../../../../src/infrastructure/persistence/messaging/messaging-line-outbox.server.ts), [delivery Worker](../../../../src/bootstrap/operations/line-messaging/line-messaging-line-delivery.server.ts)                                                                                                                                   | Deliver privately to the user with a fixed retry key. Keep source and notification data consistent while isolating failures. Verify in LINE Simulator that business actions are never repeated.                                                                                                                                       |
| 4. Rich Menu                   | [grid.ts](../../../../src/infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts)                                                                                                                                                                                                                                     | Preserve all 18 cell URIs and aliases. Check rendering and tap targets.                                                                                                                                                                                                                                                               |
| 5. Verification and publishing | Isolated local checks and [device development](#真機開發)                                                                                                                                                                                                                                                                   | Run `pnpm typecheck`, `pnpm check:dependencies`, a production build, and applicable activity transaction, E2E, and webhook tests. Use a test Channel to verify taps, location denial, successful readback, closing and resuming, private notifications, and retries. Obtain separate authorization for production Channel publishing. |

Distinguish business commits, LINE platform acceptance, and actual receipt on a phone during device verification. Simulator results alone cannot demonstrate success on a physical device. Confirm that the MINI App destination is deployed and available before changing the production menu. Never publish an undeployed URI as a production entry point.
