<a id="line-整合架構"></a>

# LINE Integration Architecture

MINI App enters through TanStack routing and LIFF, while Official Account interacts through Messaging API. Both share source use cases and IAM authorization. `AGENTS.md`

<a id="現行入口與操作"></a>

## Current Entry Points and Operations

[Directories and Runtimes](#目錄責任與執行環境) · [Account Group Binding](../../../contexts/governance/iam/CONTEXT.md#渠道綁定與交互) · [Group Attendance](messaging/group/README.md)

The [User and Platform Configuration Manual](../../../../docs/development/integrations/line/README.md) covers Console, environment variables, operation steps, and acceptance. If a Webhook is rejected, first check the raw body and Messaging Channel secret; if LINE identity cannot be mapped, check Provider, Channel, and Account registration. For extensions, use the contracts below to locate existing entry points and tests. Specification types may be prepared beforehand; add Runtime Adapters only when delivering actual use cases.

See [Changes and Acceptance](../../../../docs/development/architecture.md#變更與驗收) for target layering and adoption conditions.

<a id="預先建立的官方協定型別"></a>

## Predefined Official Protocol Types

Pure types retain official specifications and aliases or Picks from pinned SDKs without creating separate models or HTTP Clients. [Type Coverage Verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/line-protocol-types.ts) can precede product wiring.

General capability types belong in `protocol.ts` under corresponding directories. In [Messaging](messaging/), for example, message appearance and actions reside in `messages/` and `actions/`; events and Webhook management are in `events/` and `webhook/`. Sending, content, Bot, users, groups, rooms, audiences, insights, and coupons each have their own capability directory. Partner types are reserved only; enabling them still requires authorization and wiring.

The entry points below are separated by deployment and runtime.

- [Flex](messaging/messages/flex/) defines Message, Bubble, Carousel, and shared components separately.
- [Rich Menu Types](messaging/line-rich-menu-protocol.protocol.ts) reside outside production publishing input directories.
- [MINI App](mini-app/) `admin-protocol.ts` is server-side. Browser definitions are separated by environment, Session, messaging, profiles, friendship, navigation, shortcuts, and IAP.

Type coverage verification compiles via `pnpm typecheck`, checking each public operation of the ten pinned Bot SDK API Clients (the WithHttpInfo variant of the same operation adds no entry point) and complete unions for Message, Action, Flex Container/Component, Template, Imagemap Action, and Webhook Event. SDK specification additions or removals cause corresponding coverage checks to fail and require verification before updates. LIFF browser classifications follow public capabilities adopted or reserved by this repository; types do not guarantee actual runtime availability. For Login OAuth/OIDC, MINI App Server HTTP (including IAP), Quick-fill, and others without SDK types, consult official specifications below and existing Adapters; complete implementation is not claimed. Internal or disabled SDK functionality is not considered public capability.

protocol.ts only compiles, does not load → Use case and platform eligibility?; Use case and platform eligibility? (No) → Keep reserved; Use case and platform eligibility? (Yes) → Runtime Adapter and Context wiring; Runtime Adapter and Context wiring → Verify input, authorization, deadlines, retries, and token rotation; Verify input, authorization, deadlines, retries, and token rotation → Update capability matrix after platform acceptance.

<a id="能力限制與實作矩陣"></a>

## Capability, Limitation, and Implementation Matrix

SDK means pinned official packages (Bot SDK 11.4.0, LIFF 2.32.0); HTTP means official protocols can be used. The test column describes available repository case coverage, not execution in this round or real-device acceptance. Pending means the current source has no dedicated implementation, production call, or corresponding case; each row claims coverage only for its named subset. Update its row and wiring evidence below with each extension. [SDK Source](https://github.com/line/line-bot-sdk-nodejs) · [Official OpenAPI](https://github.com/line/line-openapi) · [Lockfile](../../../../pnpm-lock.yaml)

| Official Capability and Operation Ownership                                                                                                                                                                    | SDK / Protocol                                           | Repository Encapsulation                             | Production Wiring                                           | Test Evidence / To-do                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Shared credentials: issue, verify, and revoke Channel token v2.1, stateless, and short-lived tokens as applicable; long-lived tokens issued by Console                                                         | Channel Access Token client / HTTP                       | SDK contract tests                                   | Not wired                                                   | line-api-contract covers issuance, verification, key discovery, revocation; production rotation pending                      |
| Login: authorization code, state, PKCE, exchange, refresh, verification, revocation, UserInfo, ID token, profile, friendship                                                                                   | OAuth/OIDC HTTP; LIFF login belongs separately to LIFF   | ID token verification; Service Message uses UserInfo | Firebase token exchange                                     | line-auth; independent Web Login flow pending                                                                                |
| Webhook signature verification, event dispatch, retries; endpoint URL configuration, reads, and tests                                                                                                          | webhook types, signature verification, Messaging client  | Inbound, event selection, Inbox                      | Webhook route, worker                                       | webhook; simulator tests endpoint configuration and reads; production management pending                                     |
| Representation: 11 Message types, Quick Reply, Action, Flex, Template, Imagemap                                                                                                                                | messagingApi types                                       | Confirmation replies, Flex bubble, menu actions      | Registration confirmation, menus                            | webhook, rich-menu-publish; others verified per usage                                                                        |
| Transport: reply, push, multicast, narrowcast (including progress), broadcast, five validation endpoints, quotas and sent counts                                                                               | MessagingApiClient                                       | reply, outbox push                                   | worker, group notifications                                 | webhook, line-group-notifications; simulator also tests five delivery types, quota, narrowcast progress                      |
| Message content, previews, transcoding status; mark as read and loading                                                                                                                                        | Blob client, Messaging client                            | Named Adapters for group media and reading           | Conversation media downloads; mark as read uses event token | line-api-contract covers downloads, previews, transcoding, loading, and mark as read; production preview and loading pending |
| User profile, followers, link token, OA membership plans/subscriptions; bot info; group/room summary (group), counts, member IDs, member profile, leaving                                                      | Messaging client                                         | Group event normalization, bot info calls            | Group identification, registration Bot verification         | Group integration; simulator tests followers, members, link token; OA subscriptions pending                                  |
| Audience upload/append, click and impression remarketing, sharing and management; Insight deliveries, followers, demographics, interactions, aggregation units, Rich Menu statistics                           | Manage Audience, Insight, Messaging clients by operation | Pending                                              | Pending                                                     | line-api-contract covers audience CRUD/upload and some Insight; other statistics pending                                     |
| Coupon creation, reads, listing, deactivation; send Coupon Message                                                                                                                                             | Messaging client and CouponMessage                       | Pending                                              | Pending                                                     | Pending; management operations separate from message representation                                                          |
| Rich Menu definitions, images, Alias, defaults, individual/batch binding, progress, and verification                                                                                                           | Messaging/Blob clients                                   | Layout, rendering, management, publishing            | CLI, CI, editor                                             | publish, render, browser; simulator also tests individual/batch operations; individual binding must not project registration |
| LIFF initialization, environment, context, login, scope, profile, friendship, windows, messages, sharing, scanning, permanent links, plugin, language, shortcuts; Server API list, add/update, delete LIFF app | Browser LIFF; Server LIFF client                         | init, session, sharing/messaging                     | MINI App startup and login                                  | line-adapters tests sharing, line-api-contract tests LIFF management; other browser operations and management pending        |
| MINI App Service Message: acquire notification token, send by template, rotate token                                                                                                                           | HTTP                                                     | client, notification session                         | Local contracts/simulator                                   | line-api-contract; production entry point pending                                                                            |
| MINI App Quick-fill, IAP, friend-add prompts, sharing, permanent links, shortcuts                                                                                                                              | LIFF/official plugin; IAP server HTTP                    | Currently only shared LIFF and MINI App URL          | Startup routing                                             | Products, payment callbacks, Quick-fill, etc. pending                                                                        |
| MINI App built-in action button, custom path, simplified consent, review/publishing, OA/Business Manager linking, advertising and payment integrations                                                         | Platform UI, Console, individual products/providers      | Enable by application                                | Actual project eligibility requires Console verification    | Configuration acceptance and real-device records; no client for items without public operations                              |

<a id="平台專屬能力與接線範圍"></a>

### Platform-specific Capabilities and Wiring Scope

Trace the full operation index according to the ownership above. Messaging notification messages (phone number/template) and their statistics, partner module attach/detach, standby events, Shop, and similar SDK surfaces require separate verification of partner eligibility and specialized contracts; generic OA Scaffold does not enable them. Login web authorization, native iOS/Android SDKs, and LIFF browser are different runtimes; this TypeScript project handles only web/server. Where clipboard, geolocation, and camera use Web APIs directly, the user interface and browser permissions handle them. [Messaging API](https://developers.line.biz/en/reference/messaging-api/) · [Login](https://developers.line.biz/en/reference/line-login/) · [LIFF](https://developers.line.biz/en/reference/liff/) · [LIFF Server](https://developers.line.biz/en/reference/liff-server/) · [MINI App API](https://developers.line.biz/en/reference/line-mini-app/) · [MINI App Capabilities and Operations](https://developers.line.biz/en/docs/line-mini-app/)

<a id="channel地區與版本"></a>

### Channel, Region, and Version

- Login Channel ID, issued identity, and token audience must match. Messaging Channel Secret verifies signatures, Messaging Access Token sends messages, Login Channel credentials manage LIFF, and MINI App credentials send Service Messages. Read each configuration separately; do not mix tokens due to similar names or shared Provider.
- Follower and chat member ID lists are constrained by official account types and eligibility. Audience, OA Membership, Coupon, Insight, and notification messages require checking target region, plan, permissions, and data thresholds; interpret empty responses, 403, and 404 by operation. [Messaging API Limits](https://developers.line.biz/en/reference/messaging-api/)
- LIFF operation availability depends on runtime, OS, LINE and SDK versions, scope, gestures, and `isApiAvailable`. Shared layer provides environment information, while product handles unavailable operations and user cancellation. Quick-fill interface currently supports Japanese only and requires verified MINI App, separately applied-for scopes, official plugin, and LIFF ≥ 2.19; `getDummy` is development-only. Service Message requires approved purposes/templates, distinguishing developing, review, and published Channels. [Quick-fill](https://developers.line.biz/en/docs/line-mini-app/quick-fill/overview/) · [Service Message](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/)
- IAP service region and operator location must be Japan, users must bind a Japanese phone number, and LINE ≥ 15.6 and LIFF ≥ 2.26 are required in LIFF browser. Production services require verified status; unverified services are limited to Developing/Review. Client obtains products/consent/payment; server reserves, verifies purchase or refund webhook signatures, and reads history. Business Contexts own order, product grant, and refund consistency. [IAP Eligibility Conditions](https://developers.line.biz/en/docs/line-mini-app/in-app-purchase/overview/)

<a id="物件與相容性"></a>

## Objects and Compatibility

| Representation / Container       | Composable Content                                                                                                                | Verification Focus                                                                                                                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Outbound Message                 | text, textV2, sticker, image, video, audio, location, imagemap, template, flex, coupon                                            | Use `messagingApi.Message` discriminated union; inbound file, edited events, etc. use webhook types separately. quoteToken, emoji, and mention/substitution only on supported message fields |
| Message Additional Data          | quickReply items, sender, quote token; textV2 substitution supports emoji/mention                                                 | Validate by message subtype and operation. Reply/push Message and LIFF sendMessages/shareTargetPicker each support their own subset                                                          |
| Template                         | buttons, confirm, carousel, image_carousel                                                                                        | Check each template's action fields, button count, label, altText, and images; confirm has exactly two choices                                                                               |
| Flex Message                     | bubble or carousel; bubble areas contain box, button, image, video, icon, text, span, separator, etc.                             | altText; span belongs in text, icon uses baseline layout, video uses hero with alternative content; filler is deprecated but retained when reading existing representations                  |
| Imagemap                         | Dedicated area, message/uri/clipboard ImagemapAction, optional video and external link                                            | Coordinates match baseSize; URI field follows Imagemap model, distinct from general URIAction                                                                                                |
| Quick Reply                      | postback, message, URI, datetimepicker, camera, cameraRoll, location, clipboard according to official action-supported containers | Camera, camera roll, and location are quick reply-only; verify button display and behavior on mobile versions                                                                                |
| Rich Menu                        | area + postback, message, URI, datetimepicker, richmenuswitch, clipboard according to action specifications                       | Switching limited to rich menus, alias must exist; URI navigates directly, and only postback enters chat handling                                                                            |
| Template/Flex Interaction Fields | General postback, message, URI, datetimepicker, clipboard according to specific property specification                            | Broad SDK types do not guarantee acceptance by all containers; verify differences by component action and label limits                                                                       |

| Message Type                        | Five Bot delivery types including reply/push           | LIFF sendMessages           | LIFF shareTargetPicker      |
| ----------------------------------- | ------------------------------------------------------ | --------------------------- | --------------------------- |
| text, image, video, audio, location | Supported                                              | Supported                   | Supported                   |
| sticker                             | Supported                                              | Supported                   | Not listed                  |
| template, flex                      | Supported                                              | Supported under LIFF limits | Supported under LIFF limits |
| textV2, imagemap, coupon            | By type, platform eligibility, and validation endpoint | Not listed                  | Not listed                  |

LIFF supports at most five messages per call; text omits emojis or quoteToken, and video omits trackingId. Template/Flex interaction follows each method's URI action restrictions. LIFF sender is the user; do not apply Bot retry keys or treat sharing as evidence of known recipients. [sendMessages](https://developers.line.biz/en/reference/liff/#send-messages) · [shareTargetPicker](https://developers.line.biz/en/reference/liff/#share-target-picker)

| Inbound Event Family                                                      | Source / Preconditions                                                                   | Dispatch Result                                                                                                 |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| message, messageEdited, unsend                                            | user/group/room; user ID may be absent, narrow by message.type                           | Select handler using actual contracts for text, postback, general subscriptions, etc.; unsend uses messageId    |
| follow, unfollow, accountLink, membership                                 | Relationship of person and OA; binding has nonce/result, membership is OA subscription   | Convert into named events; Context determines business outcomes                                                 |
| join, leave, memberJoined, memberLeft                                     | group/room; parse event source and member data separately                                | Update chat lifecycle; do not treat groupId as userId                                                           |
| postback, beacon, videoPlayComplete                                       | Interaction, Beacon, or video with trackingId; read data, params, or trackingId by event | Treat inbound values as untrusted; dispatch only registered operations; determine replyToken and mode per event |
| Module Activation/Deactivation and Notification Message Completion Events | Official partner/specialized Channel                                                     | Register only with specialized ingress/contracts; IAP webhook verification and dispatch belong to MINI App      |

[Message and Action Object Specifications](https://developers.line.biz/en/reference/messaging-api/#message-objects) · [Webhook Event Objects](https://developers.line.biz/en/reference/messaging-api/#webhook-event-objects) · [Flex Components](https://developers.line.biz/en/docs/messaging-api/flex-message-elements/)

<a id="擴充契約與公開入口"></a>

## Extension Contracts and Public Entry Points

Create · Pure construction using SDK subtypes, preserve discriminator → Compose · Combine business content with container-allowed subtypes; Compose · Combine business content with container-allowed subtypes → Validate · Type, structure, context, and delivery endpoint; Validate · Type, structure, context, and delivery endpoint (Fail) → Retain original error and safe diagnostics; Validate · Type, structure, context, and delivery endpoint (Pass) → Deliver · Inject client, eligibility, and work, specify recipients and credentials; Deliver · Inject client, eligibility, and work, specify recipients and credentials → Separately record receipt, business result, platform acceptance, and unconfirmed outcomes.

For extensions, first confirm owner, official operation, runtime, and cases. Action changes update the container table and test required fields, out-of-bounds, and legal combinations; events test source/mode, missing fields, and retries; transports test rejection and partial failure. Update the matrix and production entry-point evidence.

[Mini App URLs](mini-app/line-url.protocol.ts) are pure; credentials, Node clients, notifications, and work storage are limited to `.server.ts`. LIFF is lazy-loaded, Login depends on authentication, and Messaging uses client/config or pure objects. Integration does not reverse-import consumers. Prefer existing SDK types, HTTP, OAuth, and retry behavior; do not build global registries, base classes, or generic Message DSLs.

<a id="目錄責任與執行環境"></a>

## Directory Responsibilities and Runtimes

| Location                                                                                               | Runtime and Actual Responsibilities                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`config/`](config/)                                                                                   | Server reads environment variables. LINE HTTP client defaults to official endpoints; tests may enable a restricted loopback simulator.                                                            |
| [`authentication/`](authentication/)                                                                   | Server provides shared ID Token verification, calling LINE Login API through shared HTTP entry point.                                                                                             |
| [LINE Login](login/)                                                                                   | Login owns Channel configuration and UserInfo.                                                                                                                                                    |
| [`mini-app/`](mini-app/)                                                                               | LIFF initialization, session, sharing, messaging, official entry URLs, Service Message HTTP protocol, and notification Session; named entry points isolate browser/server.                        |
| [Messaging runtime](messaging/line-runtime-client.server.ts) · [Management SDK](messaging/line-client.server.ts) | Production Messaging operations use bounded native HTTP; Rich Menu management and publishing retain native SDK. Both use Messaging Channel credentials and existing restricted simulation origin. |
| [`messaging/webhook/`](messaging/webhook/)                                                             | Node HTTP ingress. Verify signatures, parse envelope, normalize text directed at Bot in group or multi-person chats, then delegate to event selection and callbacks.                              |
| [`messaging/events/`](messaging/events/) · [`group/`](messaging/group/README.md)                       | Select events and durable work by chat, and convert group interactions, message retractions, and content events. See group Adapter documentation for group media and summary transport.           |
| [`messaging/chat/`](messaging/chat/) · [`inbox/`](../../persistence/messaging/messaging-line-inbox.server.ts)    | Node Worker claims commands and executes injected handlers; chat TXT parsing is an independent browser adapter. Inbox persists command/reply states, leases, and retry data in Firestore.         |
| [`messaging/delivery/`](messaging/delivery/)                                                           | Send immediate replies corresponding to reply tokens, or retriable pushes from Firestore outbox; sender eligibility is injected by caller.                                                        |
| [`messaging/messages/`](messaging/messages/)                                                           | Build confirmation and Flex messages using LINE SDK types. Event selection uses confirmation messages; registered callers provide business copy.                                                  |
| [`messaging/rich-menu/`](messaging/rich-menu/)                                                         | Shared layouts and LINE Actions, Node image rendering, management, and publishing. Editing and preview are provided by [App Feature](../../../app/features/rich-menu/rich-menu-public.entry.ts).                   |

Versions follow the [pnpm Lockfile](../../../../pnpm-lock.yaml). `@line/liff` is the Browser LIFF SDK. `@line/bot-sdk` provides server Messaging API, Webhook signature verification, LIFF Server, and Channel Token clients; message and event modules also use its types. `@line/liff-mock` is loaded by [Local Mock](../../../../mocks/line/mini-app/line-init-mock.mock.ts). MINI App Service Message uses the [Official HTTP Contract](https://developers.line.biz/en/reference/line-mini-app/), and Rich Menu server rendering uses Satori and resvg. [LINE Bot SDK](https://github.com/line/line-bot-sdk-nodejs) · [LIFF SDK Reference](https://developers.line.biz/en/reference/liff/)

<a id="真實依賴與信任邊界"></a>

## Actual Dependencies and Trust Boundaries

- LIFF identity credential → Server verification; Webhook raw body (Messaging Channel signature verification) → Resolve chat, actor, and recipient Bot; Server verification & Resolve chat, actor, and recipient Bot → Account maps UID and group bindings.
- Account maps UID and group bindings → Source use case authorizes with IAM; Source use case authorizes with IAM → Repository operational authorization, Activity, IssueClosed, delivery eligibility; Source use case authorizes with IAM → Resource Human participation rules.
- Source use case authorizes with IAM → Content group chat collection and human confirmation.

`destination` is the recipient Bot user ID. Channel secrets, Admin SDK, and notification tokens are server-only. Bootstrap injects transactions, event handlers, and delivery eligibility into TanStack Server Routes; commands use shared lease heartbeat. Command, reply, and delivery failures record only operation, work identifier, applicable attempt count, and HTTP status or fixed category, excluding exception names and bodies.

Platform conversion follows source public contracts, and Bootstrap wires business operations. App assembles Rich Menu shadcn UI; LIFF Mock is restricted to development builds. [Browser Output Acceptance](../../../../docs/development/stack/vite.md#建置與驗收)

<a id="mini-appliff-與-line-login"></a>

## MINI App, LIFF, and LINE Login

- MiniAppAccess → Firebase Auth: Restore client Auth and [verify the server cookie](../../../../docs/design/platform/session-recovery.md) concurrently. Reuse a matching actor without issuing a cookie.
- When applicable: LINE login required
  - MiniAppAccess → LIFF: Dynamically load and initialize
  - LIFF → MiniAppAccess: sessionFromLiff obtains ID Token
  - MiniAppAccess → Application server: POST /api/firebase-token
  - Application server → Application server: Verify request, Token, and registered valid identity
  - Application server → MiniAppAccess: Issue Firebase Custom Token after successful verification
  - MiniAppAccess → Firebase Auth: Log in with Custom Token
  - Firebase Auth → MiniAppAccess：Firebase ID Token
  - MiniAppAccess → Application server: POST /api/firebase-session
  - Application server → MiniAppAccess: Establish server session
- Note (MiniAppAccess, application server): UI uses Firebase UID; resource operations authorize separately

1. `miniAppUrl` builds the MINI App or LIFF URL from public configuration. After LINE redirects to the application endpoint, [Mini App Routes](../../../app/layouts/mini-app/mini-app-main.route.tsx) preserves application destination and mounts [MiniAppAccess](../../../app/features/iam/authorization/iam-mini-app-access.view.tsx). LINE LIFF URL redirects and `liff.state` handling are defined by SDK and platform contracts.
2. [Browser Session](../../../app/features/iam/identity/iam-mini-app-session.model.ts) and [miniAppSdk](mini-app/line-initialize.protocol.ts) share initialization Promise, retryable on failure. Direct external visits defer LIFF initialization until sign-in. SDK callbacks and LINE launches retain initialization with automatic external login disabled. First-time users can open a prefilled official account chat and return to recheck registration. Local tests use the mock.
3. [sessionFromLiff](mini-app/line-session.protocol.ts) → [Token Route](../../../routes/api/firebase-token/route.ts) → [Exchange Entry Point](../../../bootstrap/operations/line-identity/line-identity-line-firebase-token.server.ts). First check same origin, method, and input, then call `POST /oauth2/v2.1/verify` using Channel ID to verify issuer, audience, expiration, subject, and supplied nonce.
4. [Account Identity Wiring](../../../bootstrap/operations/account/account-line-identity.server.ts) · [Session Route](../../../routes/api/firebase-session/route.ts). Clear Firebase session and browser Auth state on logout.

<a id="分享與聊天室送訊"></a>

### Sharing and Chat Messaging

[Sharing](mini-app/line-sharing.protocol.ts) and [Chat Messaging](mini-app/line-messaging.protocol.ts) handle their respective SDK execution conditions. The former should be triggered during user gestures, reporting `unconfirmed` when closed without confirmation. The latter checks LIFF login, available chats, and `chat_message.write`. These are LIFF user actions, distinct from the server API sending messages as Official Account. [Public URL Sharing](../../../app/features/account/public-address/account-public-address.entry) calls the sharing API only when the user clicks and LIFF is initialized, logged in, and supports the picker. Otherwise open the sharing interface using [LINE Text Sharing URL](https://developers.line.biz/en/docs/messaging-api/using-line-url-scheme/). Do not automatically resend unconfirmed outcomes. Browser verifies links, local contract tests cover picker responses, and real-device delivery is pending. [LIFF URL Opening Flow](https://developers.line.biz/en/docs/liff/opening-liff-app/) · [LINE Login ID Token Verification](https://developers.line.biz/en/reference/line-login/#verify-id-token)

### Service Message

Initial → check : Obtain session after UserInfo verifies subject; check → ready : Valid with remaining quota, save new token; check → finished : Expired or quota exhausted, clear token; ready → sending : Same subject remains valid with quota, claim by version; sending → check : Success, update expiration and quota; sending → ready : Explicit rejection; sending → uncertain : Unknown result, clear token, do not automatically resend.

No production route or schedule yet. MINI App Channel Access Token and LIFF Access Token exchange at `/message/v3/notifier/token`, send templates through `/message/v3/notifier/send?target=service`, and store states in `lineNotificationSessions`. [HTTP Client](mini-app/service-message/line-client.server.ts) · [Session Wiring](mini-app/service-message/line-notification-sessions.server.ts) · [Local Contract Tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/line-api-contract.test.ts) · [LINE Service Messages](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/)

<a id="messaging-apiwebhook-與聊天室"></a>

## Messaging API, Webhook, and Chat

- POST /api/line/webhook → Raw-byte signature valid?; Raw-byte signature valid? (No) → Reject without parsing payload; Raw-byte signature valid? (Yes) → Parse then filter by chat and registered items.
- Parse then filter by chat and registered items → First persist work requiring queueing; First persist work requiring queueing (Persistence fails) → Cannot acknowledge receipt success; First persist work requiring queueing (Complete) → Perform applicable mark-as-read, immediate reply, or group handling.
- Perform applicable mark-as-read, immediate reply, or group handling (Receipt handling succeeds) → HTTP 200 confirms receipt only; Perform applicable mark-as-read, immediate reply, or group handling → Track delivery through reply or job state.

[POST Route](../../../routes/api/line/webhook/route.ts) · [handleLineWebhook](../../../bootstrap/operations/line-messaging/line-messaging-line-webhook.server.ts) · [LINE Webhook Signature Verification](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/)

| Source                   | Production Wiring                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user` personal chat     | [Account Registration](../../../bootstrap/operations/line-identity/line-identity-line-account-registration.server.ts) handles the literal registration command `註冊`, reads the verified LINE display name and offers a generated public ID with a draft-bound confirmation postback. Handler verifies source LINE user ID and recipient Bot matching API Client, then delegates to Account to create or reread existing LINE identities and accounts. This case uses immediate reply; verify Provider per `AGENTS.md` for cross-Channel LINE user ID mapping. |
| `group` group chat       | [Group Events](../../../adapters/in/line/line-group-events.adapter.ts) handles `查詢群組 ID`, `綁定專案`, `綁定儲存庫` and `建立儲存庫` after a native Bot mention, registered group commands, and Bot leave events. Queries use App to resolve the existing Account principal; Account manages group bindings and presence. Binding or unbinding via `/api/line/group-notifications` separately undergoes use case and IAM checks.                                                                                                                                                         |
| `room` multi-person chat | Webhook parsing and event selection recognize this source and text directed at Bot. Production group identification, leaving, and binding use `group`.                                                                                                                                                                                                                                                                                                                                                                                            |

<a id="命令與回覆工作"></a>

### Command and Reply Work

General command/reply jobs are written by the [Inbox](../../persistence/messaging/messaging-line-inbox.server.ts) to `lineJobs`, deduplicated by destination and `webhookEventId`. Node [Worker Entry Point](../../../bootstrap/operations/line-messaging/line-messaging-line-worker-entry.server.ts) executes command, reply, and outbox separately. Command work finds the registered handler by source, event, and operation; reply work uses original reply token. Production Webhook currently registers only the personal immediate items and explicit group handlers above. [LINE Inbox Events](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) · [LINE Groups and Multi-person Chats](https://developers.line.biz/en/docs/messaging-api/group-chats/)

[Push Jobs](../../../adapters/out/messaging/line/messaging-line-delivery.server.ts) coordinate claiming, source revalidation, request fingerprints, and receipts. [Outbox](../../persistence/messaging/messaging-line-outbox.server.ts) checks leases within storage transactions; after commit, workers recheck delivery deadlines. [Protocol Sending](messaging/delivery/line-push.server.ts) uses only fixed requests and keys. Immediate pushes must not claim background work or overwrite mismatching receipts. Replies use original Token, release on expiration, and mark as unconfirmed when attempted without acceptance evidence.

<a id="issueclosed-群組通知"></a>

### IssueClosed Group Notifications

- Repository → Repository: Check source and binding after IssueClosed
- Repository → lineDeliveries: Save group Push and fixed retry key inside transaction
- Note (lineDeliveries, delivery entry): Triggered after commit by operation, worker, or schedule
- Delivery entry → Repository: Recheck current binding and Repository state
- If: Still eligible
  - Delivery entry → LINE: Reuse original request and fixed retry key
  - Delivery entry → lineDeliveries: Record acceptance, rejection, pending retry, expiration, or unconfirmed
- Otherwise: No longer eligible
  - Delivery entry → Delivery entry: Do not send
- Note (delivery entry, LINE): Platform acceptance does not prove actual delivery

[App Event Wiring](../../../bootstrap/events/bootstrap-repository-event-bus.server.ts) · [Group Notification Composition](../../../bootstrap/operations/line-messaging/line-messaging-line-group-notifications.server.ts) · [Delivery Entry Point](../../../bootstrap/operations/line-messaging/line-messaging-line-delivery.server.ts) · [Schedule Entry Point](../../../routes/api/internal/retry-repository-events/route.ts) · [LINE API retry key](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)

## Rich Menu

Native LINE Rich Menu appears in one-to-one Official Account chats. MINI App [`/rich-menu` Editor Page](../../../app/pages/rich-menu/rich-menu-main.route.tsx) uses shared layout and artwork preview, exporting PNG through [Server Rendering](../../../bootstrap/operations/rich-menu/rich-menu-render.server.ts). The editor and CLI share one three-page source. [Native Definition](messaging/rich-menu/line-grid.protocol.ts) defaults to the daily page expanded, provides aliases for switching three pages, and uses MINI App URLs as capability entry points.

See [Menu Sequence](messaging/rich-menu/README.md) for production publishing. CLI manual creation and activation uses `manage-menu.server.ts`. [Operation CLI](../../../../scripts/line/line-rich-menu.tool.ts) · [`publishNative`](messaging/rich-menu/line-publish-native.server.ts) · [Rich Menu Rules](messaging/rich-menu/AGENTS.md) · [Publishing Workflow](../../../../.github/workflows/rich-menu.yml) · [LINE Rich Menu](https://developers.line.biz/en/docs/messaging-api/rich-menus-overview/)

<a id="驗收入口"></a>

## Verification Entry Points

- First run `pnpm check:dependencies` and `pnpm typecheck`. When browser/server imports change, inspect new artifacts according to [Bundle Acceptance](../../../../docs/development/stack/vite.md#建置與驗收).
- Verify LINE Login, Messaging, and Service Message protocols against the scenarios in [LINE Auth Tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/line-auth.test.ts), [LINE API Contract (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/line-api-contract.test.ts), and [Webhook Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/webhook.test.ts). Tests requiring Firestore start via [Firebase Emulator](../../../../docs/development/integrations/firebase.md#本機與驗收); group flows additionally run [Group Notification Integration Tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-notifications.test.ts).
- For Rich Menu, verify rendered output and publication requests. Accept LINE Console, Provider, real-device routing, and production Channel publishing in their corresponding environments according to the [LINE Local and Real-device Guide](../../../../docs/development/integrations/line/README.md).

<a id="本機聊天記錄與群組媒體"></a>

### Local Chat History and Group Media

The browser [LINE Chat History Parser](messaging/chat/line-chat-export.browser.ts) parses only local TXT files selected by users, without depending on server SDKs or credentials.

Conversation acquires platform message IDs from signature-verified group events. After policy approval, the server uses native Messaging API Data GET through shared single HTTP requests and bounded body reads to download limited content; external media URLs are excluded. Source parsing, retries, and real-device acceptance follow the [Media Operation Guide](../../../../docs/development/integrations/line/conversation/WORKFLOW.md#讓群組附件進入人工把關).

<a id="上游請求與重試"></a>

### Upstream Requests and Retries

LINE Login ID Token verification, UserInfo, and MINI App notifier non-SDK HTTP wiring share [upstream](../../http/request/http-upstream.server.ts) single-request handling, no redirects, and existing 5-second deadlines. Retain each protocol's rejection, failure, and unconfirmed outcomes; ID Token 400/401 still represent explicit credential rejection, while other non-success statuses are provider failure. Bot SDK, Webhook raw-byte signature verification, Retry Key, Reply Token, and Service Message token rotation retain their respective native contracts; LINE accepting a request must not be treated as recipient receipt.

[Retry Protocol](messaging/delivery/line-retry-protocol.server.ts) derives stable identities from ordered inputs, allowing [Review Events](messaging/messages/line-review-trial.server.ts) and group summaries to determine retry keys before writing Outbox. This module also unifies the 24-hour provider window, 60-second safety margin, and nonempty accepted-request ID for inline and durable push. HTTP 409 alone does not constitute acceptance evidence; Reply Token and notifier token rotation retain separate semantics.

<a id="sdk-傳輸限制與管理工作流"></a>

### SDK Transport Limits and Management Workflows

Bot SDK 11.4.0 provides no AbortSignal, deadline, or custom Fetch. Runtime uses fixed endpoints and upstream to cancel actual requests.

- Operation (Push, Multicast, Narrowcast, Broadcast) → 15 seconds, reuse original UUID for retries; Operation (Reply) → 5 seconds, one-time token, no retry key; Operation (Mark as read, Bot Info) → 5 seconds, bounded Bot Info parsing and subject verification.
- Operation (Media GET) → 20 seconds; 5 seconds, one-time token, no retry key (400 or expiration after possible send) → Unconfirmed; 5 seconds, one-time token, no retry key (expires without ever being claimed) → Explicitly expired.

Delivery is decided by 2xx or retry 409 with acceptance evidence; do not parse unnecessary success bodies. [Messaging client](messaging/line-runtime-client.server.ts) · [Media GET](messaging/group/line-conversation-content.server.ts) · [Native Contract](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/) · [Provider Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/provider-boundaries.test.ts) · [Webhook Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/webhook.test.ts)

Rich Menu management SDK retains native transport limitations, isolated from runtime delivery. Channel Token and LIFF management use SDK directly only in contract tests. Management and publishing require separate authorization and acceptance. [Publishing Inputs](../../../../scripts/line/line-rich-menu-release-inputs.tool.mjs)

<a id="liff-初始化與本機驗收"></a>

### LIFF Initialization and Local Acceptance

The LIFF entry is fixed within one document; dismissing prompts does not change identity. Different entry points require a new document. See [Browser Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/provider-boundaries.spec.ts) for Maps/LIFF initialization and wait boundaries.

### Bound group work

After a native Bot mention, `查詢綁定`, `解除綁定`, `查詢進度`, `填報進度`, `交付`, `質檢` and `驗收` open the authenticated MINI App. These commands do not mint a new binding proof. [Group work authorization and transitions](../../../contexts/communication/channel/model.md#line-group-work) are enforced on the server. The group sees only a generic link. The client sends the session subject to the group notifications endpoint with `group-resources` for the eligible list and `group-work` for a read or a versioned change.
