<a id="組織治理資源管理與協作領域模型"></a>

# Domain model for organizational governance, resource management and collaboration

[Current architecture · Internal Context components and cross-context collaboration](../../development/architecture.md#context-內部構件與跨域協作)

**Status** · Candidate domain model. "Current" reflects charters and source contracts in the [domain documentation index](../../../src/contexts/README.md#領域文件閱讀索引); "GitHub" denotes external references; all other content is candidate design.

This document maps enterprises, companies and departments to Enterprise, Organization and Team within IAM.Account. "Company limited by shares" and "limited company" are product scenario terms; legal entity type alone cannot determine governance or authorization. Workplaces (Repositories) contain work items (Issues). Projects, modeled after GitHub Projects v2, plan and track work across workplaces.

For implementation see [current project evidence](#216-專案現行依據); for GitHub comparisons see [external references](#215-章節依據與適用邊界).

- [Identity and organization](#1-身分帳號與個人檔案identity--profile) (1–4) covers accounts, departments, members and invitations.
- [Resources and authorization](#5-資源與所有權resource--ownership) (5–10) covers ownership, lifecycle, roles and effective access.
- [Work collaboration](#11-工作參與與指派participation--assignment) (11–17) covers work items, projects, discussions and notifications.
- [Relationships and semantics](#18-核心資料關係data-relationships) (18–20) organizes data relationships, conceptual distinctions and core questions.
- [Core rules](#21-核心業務規則business-rules) (21) covers identity, authorization, work and notifications.

The candidate model uses organization-owned workplaces as an example. Teams belong to organizations and Projects reference Issues through inclusion.

<a id="1-身分帳號與個人檔案identity--profile"></a>

## 1. Identity and profile

- User — individual account of a natural person
- Account — collective term for User, Enterprise and Organization
- Governed Account — enterprise or company
- Identity
- Authentication
- Authorization

**Current** User represents a natural person's individual account. Enterprises and companies each own rosters and governance responsibilities. Users sign in as individuals; selecting a governed account changes only operational scope. Identity identifies a subject, authentication verifies identity, and authorization determines whether that subject may perform a specified action on a target.

- Profile
- Username — public account name
- Display Name
- Avatar
- Bio

**Current** Individuals and companies share the platform-wide unique Username namespace. Historical names still point to the same account after renaming. Workplace and department URL names (Slugs) are scoped by owning account and resource kind. Names locate resources; reads still verify stable identifiers, current ownership and eligibility.

<a id="2-組織與部門結構organizational-structure"></a>

## 2. Organizational structure

- Enterprise — enterprise
- Organization — company
- Team — department
- Parent Team — parent department
- Child Team — subordinate department

**Current** A company may exist independently or belong to one enterprise. One enterprise can govern multiple companies. Departments group people and grant collective authorization; they may belong to an enterprise or company.

- Enterprise Team — enterprise-level department
- Organization Team — company-level department
- Independent Team
- Nested Team
- Team Hierarchy

**Current** When creating a department with a parent or moving it to another parent, the entire ancestor chain must reach a root department in the same company without broken links, self-reference or cycles. Removing the parent relationship preserves the department and members without requiring the old ancestor chain to be intact. [Account department model](../../../src/contexts/governance/iam/model.md)

**GitHub** Organization departments can form a hierarchy. A department has at most one immediate parent and may have multiple children. Children inherit parent access. Grants only to children do not propagate upward or sideways.

For example, Operations can read workplace A and its Customer Support team additionally has write access to workplace B. Customer Support can read A and write B; other Operations members do not acquire write access to B merely because of that grant.

<a id="21-部門管理"></a>

### 2.1 Team management

- Team Creation Permissions
- Move Team
- Change Parent Team
- Remove Parent Team

<a id="3-成員資格與隸屬關係membership"></a>

## 3. Membership

- Member
- Membership — affiliation or membership status
- Enterprise Membership
- Organization Membership
- Team Membership
- Direct Membership
- Inherited Membership
- Direct Member
- Inherited Member

A member is a person with membership in a specific organization. Direct and inherited describe how that eligibility is acquired; identify the relevant enterprise, company or department.

- Membership State
- Active
- Pending Membership
- Membership Visibility
- Former Member

**Current** Effective company members include direct roster members and those qualifying through enterprise department links. The latter must appear in both the roster of the enterprise to which the company belongs and the enterprise department roster linked by that company. This can provide company base permissions without writing back to direct roster or granting company Owner or company department membership.

**Current** Verify actual department ownership when inspecting its roster or changing members. Joining a company department requires direct company roster membership. Department members may inherit workplace roles through a complete acyclic ancestor chain in the same company without joining ancestor rosters. Recompute roles after movement or removing parent relationships while retaining other valid grants. [IAM eligibility calculation](../../../src/contexts/governance/iam/model.md#資格計算)

**Candidate** Pending membership grants no membership benefits. Former member describes a historic relationship. Public or hidden membership changes only who can view the relationship.

<a id="4-加入申請邀請與成員管理membership-management"></a>

## 4. Membership management

<a id="41-部門加入申請"></a>

### 4.1 Team membership requests

- Membership Request
- Request State
- Requester
- Approver
- Approve
- Reject
- Withdraw

**Candidate flow** A company member requests to join a department and enters Pending. An approver may approve (Approved) or reject (Rejected); the requester may withdraw (Withdrawn) before decision. Confirm membership by roster after approval.

<a id="42-邀請"></a>

### 4.2 Invitations

- Invitation
- Invitation State
- Inviter
- Invitee
- Resend Invitation
- Expiration Date
- Expired
- Invite Member
- Accept Invitation
- Revoke Invitation
- Invitation Attempt — a single invitation issuance (`attempt`)
- Decline Invitation — invitee rejects invitation (candidate)
- Cancel Invitation — candidate term

**Current** IAM uses `attempt` to distinguish issuances of the same invitation. Pending (`pending`) may become accepted (`accepted`), revoked (`revoked`) or failed (`failed`). Expiration is seven days. At `expiresAt`, only still-pending invitations read as expired (`expired`). Invitee decline and cancellation remain candidate terms.

**Current** Resending must check the previous issuance. On first redemption, IAM rechecks invitee, inviter's current eligibility, resource state and ownership generation in the same transaction. Mark accepted only after authorization succeeds. Redelivery after successful acceptance confirms the existing result only and cannot restore later-revoked access.

**Current** Accepting a governed-account invitation joins that account's roster. Workplace invitations grant access to a single workplace only and do not alter company membership. Two outcomes depend on invitation content.

- Named invitations without a role and one-time share links grant summary read access only.
- Named invitations with a role grant the individual direct role in the invitation. Repository applies the [same role policy](../../../src/contexts/collaboration/domain/repository-grants.policy.ts) at invitation and grant. Personal workplaces support Write. Company workplaces support current roles in Section 8.3.

<a id="43-成員異動"></a>

### 4.3 Membership changes

- Add Member
- Remove Member
- Leave Organization
- Reinstate Member
- Convert to Outside Collaborator
- Convert to Member — convert to full member

After leaving or removal, the individual account may remain. Grants based on former membership cease to apply; assess other sources independently. GitHub allows eligible former members to choose whether to restore old permissions upon rejoining. Rejoining alone does not guarantee restoration of roles or departments.

<a id="5-資源與所有權resource--ownership"></a>

## 5. Resource and ownership

- Resource
- Repository — workplace
- Ownership — ownership or affiliation
- Owner
- Repository Owner
- Ownership Transfer
- Repository Creation Permissions

**Current** Each workplace belongs to exactly one personal or company account. Renaming or transfer preserves Repository ID. Transfer requires actor management eligibility in both accounts. Reevaluate permissions under new ownership; even transferring back does not make pending invitations from a former ownership generation redeemable.

<a id="6-資源與帳號生命週期lifecycle"></a>

## 6. Resource and account lifecycle

- Create
- Delete
- Archive
- Unarchive
- Transfer
- Rename
- Suspend
- Restore
- Archived
- Read-only
- Suspended
- Deleted

Creation, rename, transfer, archive and delete change resource existence, name, ownership or operational state respectively. Suspension and restoration here refer to changes in account usage eligibility.

<a id="7-角色與協作身分roles--collaborators"></a>

## 7. Roles and collaborators

**Current** Enterprise Owner and Organization Owner are governed-account administrative roles. A company may have multiple active Owners; the company remains owner of its workplaces. Transferring company Owner assignment does not transfer workplaces.

<a id="71-企業"></a>

### 7.1 Enterprise

- Enterprise Role
- Enterprise Owner — enterprise's highest administrator
- Enterprise Member

<a id="72-公司"></a>

### 7.2 Organization

- Organization Role
- Organization Owner — company's highest administrator
- Organization Member
- Billing Manager
- Security Manager

<a id="73-部門"></a>

### 7.3 Team

- Team Role
- Team Maintainer — department supervisor
- Team Member

<a id="74-工作場所"></a>

### 7.4 Repository

- Repository Role
- Repository Admin

<a id="75-外部協作身分"></a>

### 7.5 Outside collaborators

- Outside Collaborator

**Current** An outside collaborator must meet both conditions: have an active individual direct role in at least one workplace owned by the company and be a non-member of that company under Section 3. Summary-only readers are excluded. This classification itself grants no permissions.

For example, someone with direct Read on a company workplace begins as an outside collaborator. Obtaining company membership via a linked enterprise department removes them from the outside collaborator list. Losing the last company membership source while retaining the direct role adds them again. Both classification changes preserve the original direct role.

<a id="8-權限與角色配置role--permission"></a>

## 8. Roles and permissions

- Role
- Permission
- Custom Role
- Role Assignment
- Base Permissions
- Member Privileges
- Permission Inheritance
- Change Role
- Change Permissions

A permission authorizes a particular operation. Roles may contain multiple permissions and are granted to individuals or departments by role assignment.

<a id="81-角色配置"></a>

### 8.1 Role configuration

- Default Role
- Predefined Role
- Base Role
- Additional Permissions

A default role applies unless specified otherwise. Predefined roles are supplied by the system. A base role supplies starting permissions for a custom role. Company base permissions provide a source of member access.

<a id="82-涵蓋公司所有工作場所的角色"></a>

### 8.2 Roles covering all organization repositories

- All-repository Read — read access to all workplaces
- All-repository Triage — triage access to all workplaces
- All-repository Write — write access to all workplaces
- All-repository Maintain — maintenance access to all workplaces
- All-repository Admin — administrative access to all workplaces

<a id="83-公司工作場所的角色"></a>

### 8.3 Organization repository roles

**GitHub** Companies may grant the following roles for individual workplaces. Assess actual access by also considering other grant sources in Section 9.

- Read — read permission
- Triage — triage permission
- Moderate — content moderation permission
- Write — write permission
- Maintain — maintenance permission
- Admin — full administrative permission

**Current** IAM effective workplace roles are Read, Triage, Write, Maintain and Admin. Moderate is only a GitHub comparison and does not enter current role ordering. Moderator is a content moderation identity; see Section 16.

None means no corresponding permission in the specified scope; it is not an assignable role. Read here means read permission, not notification read state in Section 17.

<a id="84-個人工作場所的權限身分"></a>

### 8.4 Personal repository access roles

**GitHub** Personal workplaces distinguish Owner and Collaborator. Owners may invite collaborators to work together. Collaborators gain no ownership through this, and personal workplaces do not apply company base permissions or Section 8.3 role hierarchy.

<a id="9-授權範圍與實際存取權authorization--access"></a>

## 9. Authorization and effective access

- Principal — authenticated subject
- Grantee — recipient of a grant
- Actor — operator
- Target — object of operation
- Scope

**Current** IAM uses Principal to identify the current authenticated actor. Actor records who performed the operation.

This document uses Grantee for the individual or department receiving a grant. For example, when a manager grants access to Customer Support, the manager is Actor and Customer Support is Grantee. Access denotes a subject's eligibility to access a particular resource.

- Access
- Repository Access
- Team Access
- Individual Access
- Direct Access
- Inherited Access
- Grant Access
- Remove Access / Revoke Access
- Access Control
- Access Source
- Effective Access
- Effective Permission

**Current** IAM selects the highest effective role from active Owner, individual direct role, company base permissions and team grants, then decides by operation and resource state. Public and named summaries are assessed separately in Section 10.

For example, Lin has individual write permission and department read permission on a workplace. Removing the individual grant leaves Lin able to read but not write if the department grant remains valid and no other grants or restrictions apply.

<a id="10-可見性與治理visibility--governance"></a>

## 10. Visibility and governance

- Visibility
- Public
- Private
- Internal — enterprise internal
- Change Visibility

**GitHub** Public workplaces are visible to everyone; private workplaces are limited to authorized users. Internal applies to companies in an enterprise supporting that setting. Eligible enterprise members can read internal workplaces across companies; outside collaborator status alone grants no such access.

**Current** Public summaries reveal workplace name only. Named summary read access applies to that workplace's directory and summary. Neither grants Read role. Summary-only readers cannot list or create Issues; the same applies after revoking the last effective role. [IAM read decision](../../../src/contexts/governance/iam/CONTEXT.md) · [Workplace summary](../../../src/contexts/collaboration/repository/CONTEXT.md)

Company departments also use the following visibility categories.

- Visible
- Secret — hidden

GitHub visible departments can be viewed and mentioned by company members. Secret departments are visible only to department members and company Owners, although mention text may still display the department name.

<a id="101-政策與活動紀錄"></a>

### 10.1 Policies and activity records

- Policy
- Settings
- Audit Log
- Activity
- Timeline
- Change History
- Timestamp — occurrence time

Activity Log shows collaboration history. Policies are mandatory governance rules and settings control system behavior. Issue timeline shows comments, assignments and state changes. Audit Log tracks who performed which action on which resource and when.

<a id="11-工作參與與指派participation--assignment"></a>

## 11. Participation and assignment

- Participant
- Contributor
- Collaborator
- Author — creator
- Assignment Eligibility
- Assignee
- Assignment
- Unassign
- Reassign
- Mention — mention a person or department

**Current** Issue participants derive from author, current assignee and comment authors. Participation, contribution, mention and assignment alone grant no workplace access.

**Current** In unarchived workplaces, full readers may create Issues. Triage and higher may assign, close or reopen. Each Issue has at most one assignee at a time; candidates require full read access to source workplace. Reassignment replaces the prior assignee; unassignment clears the selection.

**GitHub** One Issue may have multiple assignees. Candidates may include the actor with assignment permission, commenters, people with write access to source workplace and company members with read access to that workplace.

<a id="12-工作事項與狀態issue-management"></a>

## 12. Issue management

- Issue — work item
- Issue Number — work item number within its workplace
- Transfer Issue
- Title
- Description
- Issue Type
- Task
- Label
- Milestone — interim goal
- Issue Template
- Due Date

**Current** Workplaces manage their own labels and milestones. Identically named labels may belong to different workplaces. Each Issue can have multiple same-repository labels and at most one same-repository milestone.

**Current** Stable ID identifies the same Issue; its number is valid only within source workplace.

**GitHub** Transfer Issues only between workplaces with the same owner; private Issues cannot transfer to public workplaces. Transfer preserves comments and assignees. Matching label names and milestone names with the same due date are required at destination to retain respective links.

<a id="121-狀態與結案原因"></a>

### 12.1 State and closure reason

- Issue State
- Open
- Closed
- Reopen
- State Reason
- Completed — completed
- Not Planned — not to be carried out
- Duplicate — duplicate work item

**Current** Open Issues have no closure reason. On closure record completed (`completed`), not planned (`not_planned`) or duplicate (`duplicate`). Reopening clears closure reason. Closing and reopening retain assignment.

<a id="13-工作拆解與相依關係issue-relationships"></a>

## 13. Issue relationships

- Parent Issue
- Sub-issue
- Dependency
- Blocking — blocks other Issues
- Blocked By — blocked by other Issues
- Duplicate Of
- Cross-reference
- Progress

Parent-child relationships describe decomposition; dependencies describe work that blocks other work. Referencing another Issue alone establishes neither.

**Current** Both parent-child and blocking relationships may cross workplaces; verify eligibility at both ends on creation. Repository checks self-reference and cycles separately for each relationship type. IAM supplies actor eligibility. A sub-issue has at most one direct parent; one Issue may be blocked by multiple Issues. Removing a relationship preserves both Issues.

**Candidate** Duplicate Of points to the original Issue. Current `duplicate` closure reason explains why it was closed but cannot identify the original Issue.

For example, "Hold an information session" may decompose into "Confirm venue" and "Send notices". If notices must include the address, Confirm venue blocks Send notices. Both are sibling Issues.

<a id="14-專案與專案項目github-projects-v2"></a>

## 14. Projects and project items (GitHub Projects v2)

- Project
- Project Owner
- Organization Project
- User Project
- Project Item
- Draft Issue

**Current** Projects are owned by individuals or companies; numbers are unique per owner. Including an existing Issue requires project management and source Issue read access; it may cross workplaces and owners. A Project includes the same Issue at most once. Different Projects own their item IDs and field values independently.

<a id="141-項目操作"></a>

### 14.1 Item operations

- Add Item
- Convert to Issue — convert draft to work item
- Archive Item
- Restore Item
- Remove Item

**Current** Draft conversion requires project management and destination workplace Issue creation eligibility. The system creates the source Issue in one transaction and changes the original item to reference it. Item ID, ordering and field values remain unchanged; workplace maintains the source Issue thereafter.

**Current** Archiving an item removes it from normal views while retaining inclusion and field values for restoration. Removing inclusion dissolves the relationship between that Project and source Issue. An unconverted draft is solely Project content and cannot convert or restore after deletion.

<a id="142-欄位與排程"></a>

### 14.2 Fields and scheduling

- Project Field
- Custom Field
- Field Value
- Text
- Number
- Date
- Single Select
- Iteration
- Project Item Status — planning state (Status field)
- Priority
- Start Date
- Target Date

**Current** Status is a project-owned single-select field. Changing its value does not rewrite the source Issue closure reason. For example, one information session may be In progress in an events project and Pending scheduling in a publicity project while the source Issue remains open.

Milestones describe interim goals to achieve; iterations describe time periods for scheduling work.

<a id="143-專案檢視"></a>

### 14.3 Project views

- Project View
- Table
- Board
- Roadmap
- Filter
- Sort
- Group By
- Saved View

**Current** Table, Board and Roadmap share items readable by the current viewer. Board groups by single-select or iteration fields; Roadmap displays dates, iterations or source milestone deadlines. Filtering or deleting views does not remove inclusions.

<a id="144-專案生命週期與導覽"></a>

### 14.4 Project lifecycle and navigation

- Project State — open or closed state
- Close Project
- Reopen Project
- Delete Project
- Repository Link — workplace navigation link

**Current** Closing a Project retains content and permits reopening. Deleting it removes project-owned content. Both preserve source Issues and their states. Navigation links only connect projects and workplaces with the same owner; they grant neither automatic inclusion nor access. Cross-owner inclusion requires no navigation link.

<a id="15-專案授權project-access"></a>

## 15. Project access

- Project Access
- Project Visibility
- Project Collaborator
- Project Base Permission
- Project Read
- Project Write
- Project Admin
- Project Item Visibility

**GitHub** Projects may be public or private. Company Owners have company project Admin permission. Company member Project base permission can be No access, Read, Write or Admin. Teams, individual members and outside collaborators may receive additional grants. Personal Projects can invite individuals. No base permission does not cancel public visibility or other valid grants.

**GitHub example** When a public Project includes an Issue from a private workplace, visitors may view the public Project but require read access to the source workplace to view Issue content.

**Current** Public summary reveals only Project title. On reading included Issues, independently check current eligibility for Project and source workplace. After source revocation, exclude restricted Issues from that viewer's list and counts; inclusion relationship may remain.

**Target design** Per-project Read, Write and Admin roles become available only after IAM provides corresponding authorization contracts.

<a id="16-討論與內容管理discussion--moderation"></a>

## 16. Discussion and moderation

- Discussion
- Comment
- Discussion Category
- Announcement
- Open-ended Discussion
- Question and Answer
- Poll
- Poll Option
- Vote — act of voting
- Reply
- Reaction — emoji response
- Accepted Answer

A GitHub Discussion belongs to one category. Categories organize topics; Discussion Format determines interaction, e.g. Q&A accepts answers and polls offer options. Company-level Discussions reside in a designated source workplace. Changing company source does not automatically transfer existing discussions. Comments attach to discussions or Issues; replies address existing content.

<a id="161-內容管理"></a>

### 16.1 Content moderation

- Moderator
- Report Content
- Hide Comment
- Pin Discussion
- Lock Conversation
- Unlock Conversation
- Block User
- Unblock User
- Close Discussion
- Reopen Discussion
- Unmark as Answer

**Current** Replies target top-level comments in the same Discussion. Unmarking an answer preserves the comment. Before editing or deleting an accepted comment, unmark it as answer. Creating an Issue from Discussion preserves source discussion and content.

**Current** Closed Discussions prohibit adding, replying to, editing or deleting comments and adding/removing reactions. Eligible managers may still mark or unmark answers in closed Q&A on unarchived workplaces. These operations update answer pointer and version while preserving comment content and closure. [Discussion management contract](../../../src/contexts/collaboration/repository/CONTEXT.md)

**Current** Deleting comments clears the body and retains identity and reply links. Issue closure does not prevent eligible comment authors from editing or deleting their own comments.

**Candidate** Locking and unlocking control future interaction. Hiding limits display; reporting requests review.

**GitHub** Company Owners or Moderators may block non-members. This cancels pending company and workplace invitations and removes collaborator eligibility, assignments, watches and related relationships in company workplaces. Reconfirm effective grants after unblocking; do not assume old grants restored.

<a id="17-通知訂閱與收件匣notification--inbox"></a>

## 17. Notification and inbox

- Notification
- Subscription
- Inbox
- Notification Thread
- Notification Reason
- Notification Preference
- Watch — follow a workplace
- Unwatch — stop following
- Subscribe — subscribe to individual resource
- Unsubscribe — cancel individual resource subscription
- Unread
- Notification Read — Read flag
- Saved — saved
- Done — processed

Subscription expresses a desire to receive future updates. Mentions, assignments and discussion participation may trigger notifications. Receiving a notification grants no access to source resources.

**Current** System groups threads by recipient, workplace, source kind and source resource ID. Recipients independently set or clear read, saved and done. Users can manually mark read; read flags do not establish that the person actually saw content. Done removes threads from inbox while retaining read, saved and subscription status and does not close source Issue.

For example, unread notification may appear in Saved and Done simultaneously. If the same person receives a newer assignment satisfying subscription conditions, the Thread returns to inbox unread and not done while retaining saved. Redelivery of same version does not reset these states.

**Current** Watch scope is user and workplace; individual subscription scope is recipient and source resource. Receiving a notification solely due to Watch does not automatically subscribe to that resource. Unwatch removes only workplace-level subscription.

<a id="18-核心資料關係data-relationships"></a>

## 18. Data relationships

The following are candidate logical relationships; names do not prescribe physical tables or imply corresponding operations exist. User denotes individual grants, covering members and non-members. Outside collaborator lists and effective permissions derive from valid sources and cannot serve as independent grants.

<a id="181-身分組織與部門"></a>

### 18.1 Identity, organizations and teams

| Data relationship        | Business semantics                                                 |
| ------------------------ | ------------------------------------------------------------------ |
| user_accounts            | Mapping of natural persons to individual accounts                  |
| account_identities       | Relationship between individual accounts and verifiable identities |
| enterprise_organizations | Enterprise governance of companies                                 |
| enterprise_teams         | Enterprise ownership of enterprise departments                     |
| organization_teams       | Company ownership of departments                                   |
| organization_team_links  | Company links to departments in its parent enterprise              |
| team_hierarchy           | Parent-child relationships between departments                     |

<a id="182-成員申請與邀請"></a>

### 18.2 Members, requests and invitations

| Data relationship                  | Business semantics                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------ |
| enterprise_members                 | Affiliation between enterprises and people                                           |
| organization_members               | Direct company roster; eligibility from linked departments is derived separately     |
| team_members                       | Affiliation between departments and people                                           |
| team_membership_requests           | Requests by people to join departments                                               |
| organization_blocks                | Company blocks on non-members                                                        |
| organization_invitations           | Invitations from companies to invitees                                               |
| invitation_attempts                | Expiration, ownership generation and redemption result of one issuance               |
| repository_invitations             | Invitations from workplaces to invitees                                              |
| organization_outside_collaborators | List derived from effective company membership and individual direct workplace roles |

<a id="183-所有權與授權"></a>

### 18.3 Ownership and authorization

| Data relationship          | Business semantics                                      |
| -------------------------- | ------------------------------------------------------- |
| organization_repositories  | Company ownership of workplaces                         |
| user_repositories          | Individual ownership of workplaces                      |
| organization_projects      | Company ownership of projects                           |
| user_projects              | Individual ownership of projects                        |
| role_assignments           | Grantee, role and scope                                 |
| role_permissions           | Role-to-permission configuration                        |
| repository_team_access     | Team grants to workplaces                               |
| repository_user_access     | Individual direct role assignments on workplaces        |
| repository_summary_readers | Named summary read access for individuals on workplaces |
| project_team_access        | Team access grants to projects                          |
| project_user_access        | Individual access grants to projects                    |

<a id="184-工作事項"></a>

### 18.4 Issues

| Data relationship     | Business semantics                                             |
| --------------------- | -------------------------------------------------------------- |
| repository_labels     | Workplace ownership of labels                                  |
| repository_milestones | Workplace ownership of milestones                              |
| repository_issues     | Workplace ownership of Issues                                  |
| issue_assignees       | Current Issue assignee, at most one                            |
| issue_labels          | Issue classification labels                                    |
| issue_hierarchy       | Parent and sub-issue relationship                              |
| issue_dependencies    | Directed blocking relationship between Issues                  |
| issue_duplicates      | Candidate link to original Issue, separate from closure reason |
| issue_references      | Issue references to other Issues                               |
| issue_discussions     | Issue relationship to source discussion                        |
| issue_milestones      | Current milestone of an Issue, at most one                     |
| issue_comments        | Issue comments                                                 |

<a id="185-專案規劃"></a>

### 18.5 Project planning

| Data relationship         | Business semantics                                                |
| ------------------------- | ----------------------------------------------------------------- |
| project_items             | Project-owned drafts or stable references to source Issues        |
| project_repositories      | Navigation links between Projects and workplaces under same owner |
| project_fields            | Fields defined by Project                                         |
| project_item_field_values | Project item values for each field                                |
| project_iterations        | Periods in Project iteration fields                               |
| project_views             | Project and saved views                                           |

<a id="186-討論與通知"></a>

### 18.6 Discussions and notifications

| Data relationship       | Business semantics                                               |
| ----------------------- | ---------------------------------------------------------------- |
| repository_discussions  | Workplace ownership of discussions                               |
| discussion_comments     | Discussion comments                                              |
| comment_replies         | Replies pointing to top-level comment in same Discussion         |
| discussion_categories   | Discussion categories                                            |
| discussion_answers      | Q&A relationship to accepted answers                             |
| discussion_polls        | Discussion polls                                                 |
| poll_options            | Poll options                                                     |
| poll_votes              | Voter and selected option                                        |
| comment_reactions       | People's emoji reactions to comments                             |
| resource_mentions       | People or departments mentioned by content                       |
| notification_threads    | Thread distinguished by recipient, workplace, source kind and ID |
| repository_watches      | Individual watch on workplace                                    |
| resource_subscriptions  | Recipient subscription to individual source resource             |
| notification_recipients | Notification, recipient and recipient processing status          |
| audit_events            | Actor, action, resource and occurrence time                      |

<a id="19-核心語意與概念區隔core-semantics"></a>

## 19. Core semantics and conceptual distinctions

“≠” indicates different business meanings. Both concepts may hold simultaneously or have a one-way implication. For example, completed Issues are closed Issues, but a closed Issue is not necessarily completed.

<a id="191-身分與隸屬"></a>

### 19.1 Identity and membership

- User is one type of Account, alongside Enterprise and Organization.
- Username ≠ Display Name
- Username ≠ User ID
- Direct Membership ≠ Effective Membership
- Invitation ≠ Invitation Attempt
- Invitation State ≠ Membership State
- Principal ≠ Grantee
- User ≠ Member
- Member ≠ Membership
- Membership Request ≠ Invitation
- Invitation ≠ Membership
- Membership Visibility ≠ Membership State
- Collaborator ≠ Member
- Contributor ≠ Member

<a id="192-所有權授權與治理"></a>

### 19.2 Ownership, authorization and governance

- Ownership ≠ Membership
- Ownership ≠ Administrative Role
- Membership ≠ Authorization
- Membership ≠ Access
- Role ≠ Permission
- Permission ≠ Access
- Visibility ≠ Access
- Authentication ≠ Authorization
- Role Assignment ≠ Effective Permission
- Archive ≠ Delete
- Summary Access ≠ Full Read Access
- Transfer ≠ Grant Access
- Activity Log ≠ Audit Log

<a id="193-工作與溝通"></a>

### 19.3 Work and communication

- Assignee ≠ Owner
- Assignment ≠ Authorization
- Author ≠ Assignee
- Issue Type ≠ Label
- Parent Issue ≠ Blocking Issue
- Duplicate (closure reason) ≠ Duplicate Of (link to original Issue)
- Closed ≠ Completed
- Mention ≠ Assignment
- Subscription ≠ Notification
- Notification Read ≠ Done
- Notification Done ≠ Issue Completed
- Watch (workplace) ≠ Subscription (individual resource)
- Close Discussion ≠ Lock Conversation

<a id="194-專案與工作場所"></a>

### 19.4 Projects and workplaces

- Project ≠ Repository
- Project Item ≠ Issue
- Draft Issue ≠ Issue
- Project Item ID ≠ Issue ID
- Project Access ≠ Repository Access
- Project Visibility ≠ Project Item Visibility
- Issue State ≠ Project Item Status
- Project State ≠ Project Item Status
- Archive Item ≠ Close Project
- Repository Link ≠ Project Item
- Milestone ≠ Iteration
- Remove Item ≠ Delete Issue

<a id="20-核心問題core-questions"></a>

## 20. Core questions

| Core concept        | Question answered                                              |
| ------------------- | -------------------------------------------------------------- |
| Identity            | Who are you?                                                   |
| Principal           | Under whose identity does this request execute?                |
| Grantee             | Which person or team received the grant?                       |
| Authentication      | How is your identity verified?                                 |
| Membership          | Who are you affiliated with?                                   |
| Ownership           | Who owns the resource?                                         |
| Role                | What role do you hold?                                         |
| Permission          | What can you do?                                               |
| Access              | What can you access?                                           |
| Authorization       | Are you permitted to execute this operation?                   |
| Visibility          | Who can see it?                                                |
| Policy              | What rules must be followed?                                   |
| Audit Log           | Who did what and when?                                         |
| Invitation          | Who invited whom to establish which relationship?              |
| Invitation Attempt  | Which issuance remains redeemable and which has been redeemed? |
| Assignment          | Who is assigned to which work?                                 |
| Transfer            | From whom to whom does the resource transfer?                  |
| Lifecycle           | What is the resource's current state?                          |
| Membership Request  | Who requested to join which team and who approved?             |
| Effective Access    | Which access is currently effective and from which sources?    |
| Dependency          | Which work item blocks another?                                |
| Project Item        | Which work item or draft is included in this project?          |
| Project Item Status | What is the work item's planning state in this Project?        |
| Repository inbox    | Who received a notification, why and how is it marked?         |

<a id="21-核心業務規則business-rules"></a>

## 21. Business rules

<a id="211-身分與組織"></a>

### 21.1 Identity and organization

- A pending invitation or membership request itself provides no effective membership.
- Collaboration eligibility, actual contribution and resource access are insufficient to establish company membership. Outside collaborators cannot join company departments.
- Secret departments cannot have a parent or children. Check this constraint before hierarchy changes or making a department secret.
- Department maintainer management scope is limited to granted authority; holding that role does not automatically grant company Owner authority.
- **Current** Active Owner must both be in the enterprise or company's direct roster and have direct Owner assignment. At least one active Owner must remain after transfer, departure, removal or revocation.

<a id="212-資源與權限"></a>

### 21.2 Resources and permissions

- Even after successful authentication, authorization must be assessed by target, operation and applicable policy. Resource visibility does not grant all operations.
- Teams may receive workplace access but cannot own workplaces. Administrative roles and access do not transfer ownership.
- Company base permissions do not apply to outside collaborators. Company members may obtain permissions exceeding base permissions through higher workplace grants.
- **GitHub** Company Owners have full administrative permissions on all company workplaces. This excludes personally owned workplaces.
- **Current** After team move, revocation or eligibility change, IAM recalculates effective roles according to Section 9. Loss of last company membership source invalidates company base permissions and company team grants; independently assess individual direct workplace roles and named summary access.
- Archived GitHub workplaces are read-only. Archiving grants no new read permission. Unarchiving still uses then-effective permission.

<a id="213-工作與專案"></a>

### 21.3 Work and projects

- **Current** Assignment independently checks actor management eligibility and assignee source read permission. Assignment or unassignment changes neither ownership nor access.
- **Current** Only Issues with completed (`completed`) closure reason count as complete. Project planning progress uses that item's Status.
- **Current** Removing an included Issue from Project preserves source Issue and other Project inclusions. Removing navigation links also preserves inclusions.
- **Current** Project lists and counts apply current read permission for both project and source workplaces. Views, grouping and filters cannot broaden access.

<a id="214-討論與通知"></a>

### 21.4 Discussions and notifications

- **Current** After Discussion accepts an answer, related Issues follow their own closure workflow.
- **Current** Notification read, done and saved flags are per recipient and affect neither other recipients nor source Issues.

<a id="215-章節依據與適用邊界"></a>

### 21.5 Section references and scope

Sections 18–21 summarize relationships, questions and rules above. Relationship names and candidate flows do not represent GitHub's data structure or interface. Official GitHub comparisons follow by section.

- Sections 1–4 · [Account types](https://docs.github.com/en/get-started/learning-about-github/types-of-github-accounts), [Organization teams and permission inheritance](https://docs.github.com/en/organizations/organizing-members-into-teams/about-teams), [Organization invitations](https://docs.github.com/en/organizations/managing-membership-in-your-organization/inviting-users-to-join-your-organization), [Removing members](https://docs.github.com/en/organizations/managing-membership-in-your-organization/removing-a-member-from-your-organization), [Reinstatement](https://docs.github.com/en/organizations/managing-membership-in-your-organization/reinstating-a-former-member-of-your-organization)
- Sections 5–8 · [Personal repository permissions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository), [Organization repository roles](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization), [Transfer](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository), [Archive](https://docs.github.com/en/repositories/archiving-a-github-repository/archiving-repositories), [Predefined roles](https://docs.github.com/en/organizations/managing-peoples-access-to-your-organization-with-roles/permissions-of-predefined-organization-roles)
- Sections 9–10 · [Organization base permissions](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/setting-base-permissions-for-an-organization), [Internal visibility](https://docs.github.com/en/repositories/creating-and-managing-repositories/about-repositories), [Audit](https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/reviewing-the-audit-log-for-your-organization)
- Sections 11–13 · [Assignment and eligibility](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/assigning-issues-and-pull-requests-to-other-github-users), [Label management](https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/managing-labels), [Milestones](https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/about-milestones), [Closure](https://docs.github.com/en/issues/tracking-your-work-with-issues/administering-issues/closing-an-issue), [Sub-issues](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues), [Dependencies](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies), [Duplicates](https://docs.github.com/en/issues/tracking-your-work-with-issues/administering-issues/marking-issues-or-pull-requests-as-a-duplicate), [Issue transfer](https://docs.github.com/en/enterprise-cloud%40latest/issues/tracking-your-work-with-issues/administering-issues/transferring-an-issue-to-another-repository)
- Sections 14–15 · [Draft conversion](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/converting-draft-issues-to-issues), [Archive and remove items](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/archiving-items-from-your-project), [Iteration fields](https://docs.github.com/en/issues/planning-and-tracking-with-projects/understanding-fields/about-iteration-fields), [View layouts](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/changing-the-layout-of-a-view), [Project access](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects), [Project visibility](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-visibility-of-your-projects), [Closing and deleting](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/closing-and-deleting-your-projects), [Navigation links](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/adding-your-project-to-a-repository)
- Sections 16–17 · [Organization discussion source repository](https://docs.github.com/en/organizations/managing-organization-settings/enabling-or-disabling-github-discussions-for-an-organization), [Categories](https://docs.github.com/en/discussions/managing-discussions-for-your-community/managing-categories-for-discussions), [Discussion moderation](https://docs.github.com/en/discussions/managing-discussions-for-your-community/managing-discussions), [Organization blocking](https://docs.github.com/en/communities/maintaining-your-safety-on-github/blocking-a-user-from-your-organization), [Inbox and notification flags](https://docs.github.com/en/subscriptions-and-notifications/how-tos/viewing-and-triaging-notifications/managing-notifications-from-your-inbox), [Watch and subscription](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-subscriptions-for-activity-on-github/viewing-your-subscriptions)

<a id="216-專案現行依據"></a>

### 21.6 Current project evidence

- Account (Sections 1–4) · [Direct roster and department links](../../../src/contexts/governance/iam/model.md)
- IAM (Sections 2–4, 7–10, 15) · [Eligibility calculation](../../../src/contexts/governance/iam/model.md#資格計算), [Invitations and redemption](../../../src/contexts/governance/iam/model.md#邀請與核銷), [Invitation and outside collaborator classification acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/access-invitations.test.ts)
- Repository (Sections 5–6, 11–13, 16) · [Assignment and closure](../../../src/contexts/collaboration/domain/repository-issue.model.ts), [Repository relationship graph](../../../src/contexts/collaboration/repository/domain/issue-relation-graph/README.md) · [Issue graph policy](../../../src/contexts/collaboration/domain/repository-issue-relation-graph-issue-relations.model.ts)
- Project (Sections 14–15) · [Inclusion and draft conversion](../../../src/contexts/collaboration/project/domain/planning/project-item.md)
- Resource inputs · [File revisions, participation and confirmed evidence](../../../src/contexts/operations/resource/model.md) retain their own identities when linked to a workplace.
- Repository inbox (Section 17) · [Subscription and delivery](../../../src/contexts/collaboration/repository/CONTEXT.md#訂閱與派送), [Notification thread status and acceptance](../collaboration/notification-threads.md)
