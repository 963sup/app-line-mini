# Transport selection and responsibilities

<a id="傳輸選擇與責任"></a>

<a id="diagram-03"></a>

```mermaid
flowchart TD
    Need{"Who calls this operation?"}
    Need -->|Existing specialized protocol| Protocol["Protocol-specific"]
    Need -->|Only cross-Context, event, or background flows| Internal["Internal · Use the public contract directly"]
    Need -->|External consumers or control over HTTP| Http["HTTP"]
    Need -->|Only React, loaders, queries, or forms| Rpc["RPC"]
    Need -->|Both HTTP and in-app consumers| Both["Both · Verify each separately"]
```

In the dual-entry diagram, solid lines show execution paths and dashed lines show contract references.

<a id="diagram-04"></a>

```mermaid
flowchart TD
    External["External caller"] --> HTTP["HTTP Adapter"]
    App["In-app caller"] --> RPC["RPC Server Function"]
    HTTP -.-> Contract["Shared ID, input and output schemas, and identity policy"]
    RPC -.-> Contract
    HTTP --> Compose["Shared Composition"]
    RPC --> Compose
    Compose --> UseCase["Source use case checks resource authorization and business rules"]
    UseCase -->|Denied| Denied["Preserve each entry point’s error format"]
    UseCase -->|Allowed| Result["Return the result specified by the contract"]
```

## Transport compatibility

- Preserve published HTTP paths, responses, and rejection status codes. For RPC, generally use GET for pure queries and POST for mutations. Before switching methods, check identity middleware, caching, and request data visibility. Test both entry points separately.
- Keep the original protocols for sessions, LINE signatures, downloads, and streaming. Even if the path contains internal, Vercel Cron still requires an external HTTP GET endpoint, service authentication, and the existing retry responses.

Inbound Adapters parse requests, obtain the caller’s identity, validate the contract, and map responses. The source use case and Domain own resource authorization, business state, and events. The persistence layer maintains transaction atomicity. Introduce Ports as required by actual dependencies.

## Reverse lookup for unmatched REST routes

Paths below omit `/api`. Start with the actor, target, state transition and returned resource.
A related operation in the pinned GitHub snapshot is a migration target, never an exemption.
Keep reporting each unmatched method until the wire contract is verified.

### Existing operations behind custom paths

- POST `/iam/memberships` combines organization add/remove
  (`orgs/set-membership-for-user`, `orgs/remove-membership-for-user`) with public visibility.
  Only the authenticated member can publish or hide their own membership via the public membership routes.
- POST `/iam/team-memberships` uses grant/revoke commands. Resolve organization, team slug and username
  for `teams/add-or-update-membership-for-user-in-org` and `teams/remove-membership-for-user-in-org`.
  Preserve pending invitation versus active membership.
- GET `/projects/boards` collapses two owner kinds. Split `projects/list-for-org` and
  `projects/list-for-user` using the resolved owner.
- POST `/projects/items` adds an issue or removes its association. Use the appropriate org/user
  add-item and delete-item operations. Removal addresses the project item ID, not the issue number.

### Mixed commands

- POST `/account/ownerships` includes `orgs/get` and `orgs/delete` candidates. Updating an organization
  profile does not establish that login renames or visibility changes are supported. Creation, enterprise
  affiliation, enterprise lifecycle and platform owner transfer require separate evidence. Organization
  admin membership alone cannot transfer account ownership.
- POST `/account/teams` combines `teams/create`, `teams/update-in-org` (name, privacy and parent)
  and `teams/delete-in-org` with team creation policy and enterprise team lifecycle and links.
  An organization parent team and an enterprise association have different scopes.
- POST `/repository/access` combines collaborator list/add/remove and permission changes with
  `teams/add-or-update-repo-permissions-in-org` and `teams/remove-repo-in-org`.
  Separate effective access from direct grants. Repository base permission cannot be implemented
  by changing an entire organization's default permission.
- POST `/repos/$owner/$repo/version-control` hides fork creation and sync, template generation,
  branch rename and protection, default branch and template settings, pull creation, update,
  close/reopen, merge, branch update, reviewer requests, reviews, dismissals and comments.
  Use the corresponding repos and pulls operations. Branch and tag creation/deletion require real
  Git refs and object identities. Initialization, snapshot push and local refresh require separate
  analysis. A local revision alone cannot supply a Git object graph.

### Projections and snapshot limits

- GET `/directory/account` resolves multiple account kinds. Route user and organization reads
  through their respective resources. Enterprise resolution remains distinct.
- GET `/directory/accounts` lists the caller's accessible accounts. Membership, identity and
  enterprise scopes cannot be reconstructed solely from the authenticated user's organizations.
- GET `/projects/summary` exposes a public projection. Resolve owner kind and project number before
  comparing with `projects/get-for-org` or `projects/get-for-user`. Preserve field visibility.
- GET `/repository/summary` projects public repository data. Compare with `repos/get` after resolving
  the owner and name. Do not expose private fields to fill the response.
- GET `/repository/files/download` reads a stored file by repository, file ID and revision ID.
  GitHub contents uses a path and ref. No verified conversion exists for arbitrary stored files.
- POST `/projects/boards` creates a project. The pinned REST snapshot supports creating views
  and draft items, neither of which creates the project itself.
- POST `/projects/settings` renames, closes, reopens or deletes a project. The snapshot's item
  update and deletion operations target a different resource. Keep these lifecycle gaps open.

### Business and transport extensions

- POST `/automation/follow-ups` reads and executes business follow-ups, without a workflow run identity.
- POST `/content/announcements` manages publication, revisions, withdrawal and reader receipts.
  A notification read marker alone cannot express the publication lifecycle.
- POST `/finance/claims` binds receipts and approvals to a financial claim. Issue closure has no
  equivalent financial effect.
- POST `/knowledge/entries` manages draft, verification, publication and withdrawal. Writing file
  contents cannot establish verification.
- POST `/firebase-session` establishes a platform session. DELETE `/firebase-session` ends it.
  Neither action manages a GitHub application authorization.
- POST `/firebase-token` exchanges platform identity for a Firebase credential with a different issuer.
- GET `/internal/repository-event-retries` triggers scheduled retry processing for internal events.
  GitHub webhook redelivery requires a specific GitHub delivery.
- POST `/line/group-notifications` targets a LINE group outside the GitHub notification inbox.
- POST `/telegram/identity` binds a Telegram identity to a platform principal.
- POST `/line/webhook` receives LINE events under LINE's signature contract.
- POST `/telegram/webhook` receives Telegram updates under Telegram's delivery contract.
  GitHub webhook configuration operations manage outbound subscriptions.
