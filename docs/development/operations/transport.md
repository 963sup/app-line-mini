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

- Named organization membership uses GET, PUT and DELETE on
  `/orgs/$org/memberships/$username`. Team membership uses the same methods on
  `/orgs/$org/teams/$team_slug/memberships/$username`. Resolve current names and require the
  observed roster version in `If-Match` on writes. Only a direct active member can be read back.
  Local admission does not implement pending invitations or admin promotion.
- Private membership and team roster RPCs support enterprises and accounts without public names.
  Named organization and team changes use the REST methods above.
  Publishing or hiding membership is distinct from adding or removing a member.
- The Project directory RPC retains the authenticated workspace projection with capabilities,
  detail and graph selection. Named summaries use GET `/users/$username/projectsV2` or
  `/orgs/$org/projectsV2`. Personal lists require the signed-in owner. Organization lists recheck
  membership. The supported filters are `is:open` and `is:closed` with project-number cursors.
- Project item writes use POST `/$project_number/items` and DELETE `/$project_number/items/$item_id`
  beneath either named project collection. The former POST `/projects/items` dispatch was removed.
  Add an Issue by local string ID or by repository owner, name and issue number. Delete by the
  inclusion ID. The write rechecks project ownership, number and authorization in the transaction.
  Pull request inclusion, numeric GitHub IDs and the full GitHub response remain unresolved.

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
- POST `/repos/$owner/$repo/forks`, POST `/repos/$owner/$repo/pulls` and
  PATCH `/repos/$owner/$repo/pulls/$pull_number` use dedicated contracts. A fork copies one
  selected branch into the caller's personal repository. A pull resolves the base from the route
  and the head independently. Editing preserves omitted title, body and draft fields. Responses
  are mutation receipts. Full GitHub representations and additional request options remain open.
- POST `/repos/$owner/$repo/version-control` still combines fork synchronization, template
  generation, branch rename and protection, default branch and template settings, pull close,
  reopen, merge, branch update, reviewer requests, reviews, dismissals and comments.
  Use the corresponding repos and pulls operations. Branch and tag creation/deletion require real
  Git refs and object identities. Initialization, snapshot push and local refresh require separate
  analysis. A local revision alone cannot supply a Git object graph.

### Projections and snapshot limits

- The private account RPC only returns the caller's own ID and creation time.
  Public user and organization resources have separate visibility rules.
- The signed-in directory RPC lists the caller's accessible accounts. Membership, identity and
  enterprise scopes cannot be reconstructed solely from the authenticated user's organizations.
- The Project summary RPC exposes a public projection. Resolve owner kind and project number before
  comparing with `projects/get-for-org` or `projects/get-for-user`. Preserve field visibility.
- The Repository summary RPC projects public repository data. Compare with `repos/get` after resolving
  the owner and name. Do not expose private fields to fill the response.
- GET `/repository/files/download` reads a stored file by repository, file ID and revision ID.
  GitHub contents uses a path and ref. No verified conversion exists for arbitrary stored files.
- The Project creation RPC creates a project. The pinned REST snapshot supports creating views
  and draft items, neither of which creates the project itself.
- The Project settings RPC renames, closes, reopens or deletes a project. The snapshot's item
  update and deletion operations target a different resource. Keep these lifecycle gaps open.

### Profile and settings

- PATCH `/user` updates profile fields. Platform language, presence and account deletion use
  the locale RPC, the profile status RPC and DELETE `/account/deletion`.
  Deletion requires literal confirmation and the expected session subject. Only IAM holds
  the durable removal port. Profile and status commands cannot invoke it.
- Issue responses resolve active labels, milestone totals and visible comment counts in the
  repository snapshot. Archival locks discussion. A close or reopen includes its own change
  in milestone counts. Missing public usernames never expose private actor IDs.
  These platform actions have distinct ownership and do not update GitHub profile attributes.
- PATCH `/repos/$owner/$repo` applies name and description atomically. Combining either with
  archival requires an observed governance version. An archived repository must be reopened
  independently. Site configuration stays a separate operation with its own authorization.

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

## REST verification scope

The following numbers identify the 112 findings at commit `6fa9026e`. They are historical
references. Regenerate the live findings with `pnpm check:contracts`.

- 011, 012, 016, 018, 033, 034, 036 cover owner resolution and project item identity described
  above. The ID-based project inclusion command is still available through RPC.
- 038, 039, 042 cover shared PATCH handlers. Keep individual command obligations when permission,
  concurrency or replay rules differ. Issue edits require a content revision. Assignment and
  state changes require a resource version. Never split one HTTP patch into sequential writes.
- 046–048 now have dedicated fork and pull routes. Local optimistic writes still require
  request identity and source revisions. A receipt does not supply a complete GitHub resource.
- 049–054 cover repository, workflow, commit and issue selection. Filter authorized results
  before pagination. Personal repository selection is currently owner-scoped. Workflow creation
  accepts one UTC day or inclusive day range. The source has no GitHub check suite or Git SHA.
  Commit filters use snapshot provenance. Issue filters use type and custom field values.
- 055–060 and 071 use repository creation and settings. Creation supports a description and
  explicit private visibility. Publication and access changes have distinct authorization.
  Unsupported Git hosting, security and feature settings remain rejected.
- 061–065 cover Issue mutation bodies inside route envelopes. A single login, a one-element
  assignees array or an empty assignment can map to the local single-assignee model.
  Creation does not silently attach labels, milestones or project fields.
- 066–070 separate account actions from profile updates. Email, blog, Twitter username and
  hiring availability are public contact preferences, separate from login identity.
- 083, 094–097, 100 and 104 cover composite schema checks. Require every intersection member,
  a proven union match and exclusive alternatives for oneOf. Unproved overlap stays visible.
- 091–093 and 098 cover comments, detail and list responses. Return the committed comment,
  a single issue or a paginated array. Keep triage authority in the response header. Do not
  synthesize node IDs, author profiles, timestamps or comment counts from missing data.
