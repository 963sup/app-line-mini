# Verification criteria for entry points and compatibility

<a id="入口與相容性驗收依據"></a>

- The public Project summary RPC locates a Project by Owner and Project sequence number. Tests must cover the largest valid number, hidden and missing Projects, and the public title. Use case tests · RPC projection tests
- Project management binds the submitted subject to the authenticated session. [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/project/project/manage-project.functions.ts)
- [IAM roster transitions](../../domain/iam.invariants.md#ports) use account.owner.remove for owner removal. Adding an absent user with a dormant Owner assignment returns invalid. An invitation grant that cannot admit the user fails before redemption. Revoke the stale assignment through account.owner.remove before retrying against the new version. [IAM-ROSTER-01](../../oracles/organization/ownership-transition.md)
- Account management preserves the last-owner result in RPC. Named REST changes map it to 409. [Adapter](../../../src/contexts/governance/adapters/inbound/functions/iam/ownership/manage-owners.functions.ts)
- Named contract checks start from declarations and look for Adapters. Removing the last declaration leaves no starting point. Also check for missing contracts by tracing back from production entry points. Test the negative case by removing the contract while leaving the entry point executable.
- The scaffolding tool identifies a unique Composition from the contract wiring. It stops if multiple RPCs prevent a unique match. Dry runs and writes use the same criteria. Existing HTTP metadata must correspond to an existing Route and Adapter. Rerunning the tool must never fabricate missing wiring.
- Rich Menu RPC returns a PNG Response directly. Browser tests read the dimensions from the binary data. The scheduled entry point uses a service secret and returns 503 when failed events remain. Test these entry points with their original protocol inputs, authorization, and responses. PNG tests · Scheduled job tests

## Named governance resources

Use current public names in REST. The organization path accepts GET, PATCH and DELETE.
The team path adds the current team slug and supports the same methods.
The collaborator path binds the repository address and username for GET, PUT and DELETE.
Mutations require a single strong If-Match tag with the observed version in quotes.
Organization and team versions start at one. Direct repository grants start at zero.
A stale write returns 409. A removal cannot supply another target in the body.

- An organization PATCH changes either the display name or `default_repository_permission`.
  The latter uses the existing base permission command and ownership version. Neither changes login.
- Team updates use the display name and may include a description and mention notifications.
- Collaborator removal revokes both direct sources in one version and keeps inherited sources.
- Account deletion uses the signed-in subject, an explicit confirmation and the existing identity cleanup.
- Account management, team hierarchy, enterprise links and repository policy use authenticated RPC.
  These commands continue to validate their own selectors and run the original use cases.

Public project pages require a resolvable creator for each returned row. A missing creator or
public login yields a conflict for the page. The owner cannot stand in for the creator.
The current user response counts published repositories and Gists separately from social edges.
Repository homepage updates share the metadata transaction and accept null to clear the URL.

### Repository settings and ownership

A named repository exposes the resolved User or Organization identity. A qualified work
reference uses the target owner, even when the request starts from another repository.
IDs stay strings. Work numbers stay positive integers.

Creation and settings share four switches. An absent switch defaults to enabled on creation
and retains its stored value on PATCH. The creation receipt binds the submitted switches.
Changing a switch needs Owner authority and the observed `governanceVersion` as
`expectedVersion`. Send visibility, rename and archive transitions separately.
A Maintainer can still change descriptive metadata independently.

| Field             | Effect when disabled                                         |
| ----------------- | ------------------------------------------------------------ |
| `has_issues`      | Reject new issues before number allocation. Preserve replay. |
| `has_discussions` | Reject new categories and discussion openings.               |
| `has_projects`    | Reject new links. Permit removal from active repositories.   |
| `has_wiki`        | Reject Wiki writes. Preserve historical reads.               |

The authenticated user's `collaborators` counts distinct direct grantees across owned
private repositories, excluding the owner. `total_private_repos` adds readable private
repositories under other owners to `owned_private_repos`. Exclude summary-only grants,
public repositories and internal visibility from that addition.

### Authorized REST fields

- Organization repository creation and listing bind the owner ID to the resolved organization.
  A personal member query can cross owners. Never use the viewer's login for those addresses.
- Creation records the initial document branch and timestamp in the idempotency receipt.
  A retry returns those original facts after rechecking ownership. An incomplete receipt conflicts.
  No submitted revision means a null submission time. Summary access omits version history.
- Organization statistics count public repositories. Team counts deduplicate current direct
  members without returning the roster. The signed-in user sees owned private repositories
  and private Gists. Owned counts exclude other people's repositories shared with that user.
- Issue content edits carry the observed content revision. Changes to workflow status, type or
  custom fields require write access even for the original author. A metadata-only change records
  one prior version and one event. A stale edit conflicts. Unchanged values create no revision.

- The classification PATCH uses the work version. Omitted labels or milestone remain unchanged.
  An empty array clears labels and null removes the milestone. The write checks all references
  before replacing assignments. Duplicate closure accepts a stable same-repository issue ID.
  Reopening clears the duplicate reference.
- Team timestamps follow the team incarnation. Only effective changes advance the update time.
  Repository counts include direct grants for that incarnation visible to the caller.
  Organizations support projects and links to repositories under the same owner.
- Repository module flags describe platform availability, independently of write permissions.
  Issues, projects, Wiki and discussions are available. Pages hosting is unavailable.
  Open work includes open issues and open review proposals. Creation starts at zero.
  Detail reads count both in one authorized snapshot. Directory and summary reads omit counts.

Verify settings, identity fields, timestamps and statistics against authorized local projections.
Consult GitHub Docs when changing shared behavior and record deliberate adaptations at their owner.
Do not advertise an unsupported capability or supply a fabricated count to satisfy the schema.

<a id="已追查的雙傳輸用例"></a>

## Traced public summary use cases

| Operation                 | Call chain, authorization, and behavior                                                                                                                                                                                                                                 |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public Project summary    | The guest Project route loader calls RPC through a UI export. The RPC locates the Project by ownerId and number. The Application checks visibility and returns only the title. Private and missing Projects both yield not-found. The query causes no state transition. |
| Public Repository summary | The Repository route calls RPC through a UI export. The Application checks both the resource’s ownerId and its visibility and exposes only the name to guests. An incorrect Owner and an invisible Repository both yield not-found.                                     |

The dual-transport contract check compares the Composition module and exported symbol called by each Adapter. It must reject a change to a different export even if the schemas match.

<a id="複合入口分派清冊"></a>

## Dispatch inventory for composite entry points

Each parser has one row, with separate columns for queries and commands. Actions shared by both transports appear only once. Preserve public HTTP paths, methods, and success status codes during migration. The resource paths for Issues and comments correspond to create and comment, respectively.

| Parser                                                                                                                                         | Resource                  | Query                   | Command                                                                            | Entry points                                                                                                                                                                                                                                 | Execution path                                                                                                                                                                                                                                                                                                                       | Authorization and state                                                                                                                                                                                                   | Behavioral tests |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| [iam / manage-owners](../../../src/contexts/governance/ports/inbound/organization-manage-owners.in-port.ts)                                    | iam / ownership           | inspect                 | rename, delete, create, grant, remove, transfer                                    | [RPC](../../../src/contexts/governance/adapters/inbound/functions/iam/ownership/manage-owners.functions.ts)                                                                                                                                  | [Composition](../../../src/bootstrap/operations/account/ownership/account-manage-owners.server.ts) → [Use case](../../../src/contexts/governance/application/organization-manage-owners.command.ts) → [Port](../../../src/contexts/governance/ports/outbound/organization-manage-owners.out-port.ts)                                 | The inspect action reads through Services. For creation, Services validates the account. Other mutations check the version. Roster and Owner changes go through changeOwnership, which rejects removal of the last Owner. | Pending          |
| [iam / manage-teams](../../../src/contexts/governance/contracts/organization-manage-teams-input.schema.ts)                                     | iam / team                | —                       | affiliate, detach, set-parent, link, unlink, delete, create, rename                | [RPC](../../../src/contexts/governance/adapters/inbound/functions/iam/team/manage-teams.functions.ts)                                                                                                                                        | [Composition](../../../src/bootstrap/operations/account/team/account-manage-teams.server.ts) → [Use case](../../../src/contexts/governance/application/organization-manage-teams.command.ts) → [Port](../../../src/contexts/governance/ports/outbound/organization-manage-teams.out-port.ts)                                         | Check account permissions and the version before updating. Check ownership and cycles when creating a team or changing its parent. Enterprise affiliation also requires enterprise management rights.                     | Pending          |
| [project / manage-issue-items](../../../src/contexts/collaboration/contracts/project-item-manage-issue-items.contract.ts)                      | project / project-item    | —                       | add, remove                                                                        | [HTTP](../../../src/contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts) + [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/project/project-item/manage-issue-items.functions.ts) | [Composition](../../../src/bootstrap/operations/project/project-item/project-issue-items.server.ts) → [Use case](../../../src/contexts/collaboration/application/project-manage-issue-items.command.ts) → [Port](../../../src/contexts/collaboration/ports/outbound/project-manage-issue-items.out-port.ts)                          | Require Project management rights. The add action also checks read access to the source Issue. The remove action uses the ProjectItem ID.                                                                                 | Pending          |
| [project / manage-views](../../../src/contexts/collaboration/contracts/project-view-manage-views.contract.ts)                                  | project / project-view    | —                       | create, delete, update                                                             | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/project/project-view/manage-views.functions.ts)                                                                                                                         | [Composition](../../../src/bootstrap/operations/project/project/project-edits.server.ts) → [Use case](../../../src/contexts/collaboration/application/project-access.service.ts) → [Port](../../../src/contexts/collaboration/application/project-access.service.ts)                                                                 | Check the subject and Project management rights. Use the version for updates and removals.                                                                                                                                | Pending          |
| [project / manage-project](../../../src/contexts/collaboration/contracts/project-manage-project.contract.ts)                                   | project / project         | —                       | close, reopen, delete, rename                                                      | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/project/project/manage-project.functions.ts)                                                                                                                            | [Composition](../../../src/bootstrap/operations/project/project/project-container.server.ts) → [Use case](../../../src/contexts/collaboration/application/project-manage-project.command.ts)                                                                                                                                         | Require write access for the individual or organization Owner. Check the version when closing or reopening and validate the title when renaming.                                                                          | Pending          |
| [project / manage-repository-links](../../../src/contexts/collaboration/contracts/project-repository-link-manage-repository-links.contract.ts) | project / repository-link | —                       | link, unlink                                                                       | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/project/repository-link/manage-repository-links.functions.ts)                                                                                                           | [Composition](../../../src/bootstrap/operations/project/repository-link/project-manage-repository-links.server.ts) → [Use case](../../../src/contexts/collaboration/application/project-manage-repository-links.command.ts) → [Port](../../../src/contexts/collaboration/ports/outbound/project-manage-repository-links.out-port.ts) | Check the subject, verify the Repository Owner and management rights, and store the navigation link in Project.                                                                                                           | Pending          |
| [repository / manage-access](../../../src/contexts/collaboration/contracts/repository-manage-access-input.schema.ts)                           | repository / access       | inspect-direct, inspect | grant-direct, revoke-direct, set-base, grant, revoke                               | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/repository/access/manage-access.functions.ts)                                                                                                                           | [Composition](../../../src/bootstrap/operations/repository/access/repository-manage-access.server.ts) → [Use case](../../../src/contexts/collaboration/application/repository-access-policy.command.ts) → [Port](../../../src/contexts/collaboration/ports/outbound/repository-manage-access.out-port.ts)                            | The compatibility entry point dispatches to named use cases for reading policy, setting base permissions, and granting or revoking team access.                                                                           | Pending, Pending |
| [repository / manage-discussions](../../../src/contexts/collaboration/contracts/repository-manage-discussions-input.schema.ts)                 | repository / discussion   | —                       | create-category, start, create-issue, comment, answer, close, reopen, clear-answer | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/repository/discussion/manage-discussions.functions.ts)                                                                                                                  | [Composition](../../../src/bootstrap/operations/repository/discussion/repository-discussions.server.ts) → [Use case](../../../src/contexts/collaboration/application/repository-manage-discussions.command.ts) → [Port](../../../src/contexts/collaboration/ports/outbound/repository-manage-discussions.out-port.ts)                | Readers can start discussions and comment. Other actions require management rights. An answer must belong to the corresponding discussion.                                                                                | Pending          |
| [resource / write-file](../../../src/contexts/operations/contracts/resource-write-file-input.schema.ts)                                        | resource / information    | —                       | create, revise                                                                     | [RPC](../../../src/contexts/operations/adapters/inbound/functions/resource/information/file/write-file.functions.ts)                                                                                                                         | [Composition](../../../src/bootstrap/operations/content/file/content-write-file.server.ts) → [Use case](../../../src/contexts/operations/application/resource-write-file.command.ts) → [Port](../../../src/contexts/operations/ports/outbound/resource-write-file.out-port.ts)                                                       | Require management rights. Creation requires a valid title. Revisions must preserve existing versions and handle conflicts.                                                                                               | Pending          |
| [repository / manage-issue-evidence](../../../src/contexts/collaboration/contracts/repository-manage-issue-evidence-input.schema.ts)           | repository / issue        | —                       | link, unlink                                                                       | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/repository/issue/manage-issue-evidence.functions.ts)                                                                                                                    | [Composition](../../../src/bootstrap/operations/repository/issue/repository-manage-issue-evidence.server.ts) → [Use case](../../../src/contexts/collaboration/application/repository-manage-issue-evidence.command.ts) → [Port](../../../src/contexts/collaboration/ports/outbound/repository-manage-issue-evidence.out-port.ts)     | Require Repository management rights. The Issue references a specific file version in the same Repository.                                                                                                                | Pending          |
| [repository / manage-issue-relations](../../../src/contexts/collaboration/contracts/repository-manage-issue-relations-input.schema.ts)         | repository / issue        | —                       | link, unlink, reparent                                                             | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/repository/issue/manage-issue-relations.functions.ts)                                                                                                                   | [Composition](../../../src/bootstrap/operations/repository/issue/repository-manage-issue-relations.server.ts) → [Use case](../../../src/contexts/collaboration/application/repository-manage-issue-relations.command.ts) → [Port](../../../src/contexts/collaboration/ports/outbound/repository-manage-issue-relations.out-port.ts)  | Require management rights over the source. A sub-issue also requires management rights over the target. Writes must respect cycle and parent constraints.                                                                 | Pending          |
| [repository / manage-issue](../../../src/contexts/collaboration/contracts/repository-manage-issue-input.schema.ts)                             | repository / issue        | —                       | create, comment, reopen, assign, close                                             | [HTTP](../../../src/contexts/collaboration/adapters/inbound/http/repository/issue/manage-issue.http.server.ts)                                                                                                                               | [Composition](../../../src/bootstrap/operations/repository/repository-manage-issue.server.ts) → [Use case](../../../src/contexts/collaboration/application/repository-manage-issue.command.ts) → [Port](../../../src/contexts/collaboration/ports/outbound/repository-manage-issue.out-port.ts)                                      | Users with access can open Issues and comment. Changes to status and assignments require management rights. Assignments also require an eligibility check on the assignee.                                                | Pending          |
| [repository / manage-labels](../../../src/contexts/collaboration/contracts/repository-manage-labels-input.schema.ts)                           | repository / label        | —                       | assign, unassign, create, delete, edit                                             | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/repository/label/manage-labels.functions.ts)                                                                                                                            | [Composition](../../../src/bootstrap/operations/repository/repository/repository-classifications.server.ts) → [Use case](../../../src/contexts/collaboration/contracts/repository-application.api.ts) → [Port](../../../src/contexts/collaboration/contracts/repository-application.api.ts)                                          | Require Repository management rights. Preserve assignments on rename and remove the projection after deletion.                                                                                                            | Pending          |
| [repository / manage-milestones](../../../src/contexts/collaboration/contracts/repository-manage-milestones-input.schema.ts)                   | repository / milestone    | —                       | unassign, assign, create, delete, close, reopen, edit                              | [RPC](../../../src/contexts/collaboration/adapters/inbound/functions/repository/milestone/manage-milestones.functions.ts)                                                                                                                    | [Composition](../../../src/bootstrap/operations/repository/repository/repository-classifications.server.ts) → [Use case](../../../src/contexts/collaboration/contracts/repository-application.api.ts) → [Port](../../../src/contexts/collaboration/contracts/repository-application.api.ts)                                          | Require Repository management rights. Check the version for edits and account for the previous milestone when assigning a new one.                                                                                        | Pending          |

Project manage shares identity checks and Owner write authorization across rename, delete, close, and reopen. The rename action validates the title. The close and reopen actions check the lifecycle version. The delete action removes the Project based on the Owner snapshot. Both HTTP and RPC call performProjectChange. RPC also checks the subject. Preserve existing HTTP paths and RPC rejection conditions.

<a id="傳輸入口與意圖的雙向對照"></a>

## Mapping transport entry points to intents in both directions

Expand the inventory below by intent prefix or search by [full operation ID](../workflow/codex.md#按需讀取文件). The production entry point column shows current wiring. The target column shows the selected transport. Both (retain HTTP) requires the public HTTP endpoint to remain available during UI migration. A dash indicates no additional notes. Within each table, only the first occurrence of a repeated verification source is linked. The inventory checker requires the literal values `Protocol` and `Retain protocol`.

`pnpm check:contracts` checks production entry points against contract IDs in both directions. Preserve existing request and response formats and response guarantees such as `private, no-store` during migration. Verification sources provide traceability. Use actual test results to establish coverage.

<a id="移除直接-owner-的相容入口"></a>

### Removing a direct Owner

Only account.owner.remove can revoke direct ownership. Membership changes reject the retired action.

<a id="diagram-05"></a>

```mermaid
flowchart TD
    A["Account manage-owners/remove"] --> C["ownershipServices.change"]
    C --> D{"Actor authorized, version current, and at least one eligible Owner remaining?"}
    D -->|Yes| E["Account removes the target from directOwners and preserves membership"]
    D -->|No| F["Reject the change and keep the original assignment"]
```

Removing a member changes membership and is a separate intent. [IAM ownership rules](../../../src/contexts/governance/domain/organization-ownership.policy.ts) · [IAM intent mapping](../../../src/contexts/governance/application/organization-change-owner-eligibility.command.ts) · [Transaction service](../../../src/contexts/governance/application/organization-ownership.service.ts)
