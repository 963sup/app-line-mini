# HTTP API 路由對照表

由 `pnpm docs:api` 產生。每列對應一個 HTTP 方法，Path 連到 Route。「服務端模組」列出該 Route 直接匯入的服務端模組。「契約」依 Method 與 Path 對應至具名 Operation Contract，尚無對應時顯示「—」。本表提供來源導覽，行為驗收見各操作的測試。

| Method | Path／Route | 服務端模組 | 契約 |
| --- | --- | --- | --- |
| POST | [`/api/account/list-my-accounts`](account/list-my-accounts/route.ts) | [list-my-accounts.http.server.ts](handlers/account/directory/list-my-accounts.http.server.ts) | — |
| POST | [`/api/account/manage-owners`](account/manage-owners/route.ts) | [manage-owners.http.server.ts](handlers/account/ownership/manage-owners.http.server.ts) | — |
| POST | [`/api/account/manage-teams`](account/manage-teams/route.ts) | [manage-teams.http.server.ts](handlers/account/team/manage-teams.http.server.ts) | — |
| POST | [`/api/account/read-account`](account/read-account/route.ts) | [read-account.http.server.ts](handlers/account/directory/read-account.http.server.ts) | — |
| POST | [`/api/firebase-session`](firebase-session/route.ts) | [firebase-session.server.ts](../../bootstrap/operations/account/identity/firebase-session.server.ts) | — |
| DELETE | [`/api/firebase-session`](firebase-session/route.ts) | [firebase-session.server.ts](../../bootstrap/operations/account/identity/firebase-session.server.ts) | — |
| POST | [`/api/firebase-token`](firebase-token/route.ts) | [line-firebase-token.server.ts](../../bootstrap/operations/line-identity/line-firebase-token.server.ts) | — |
| POST | [`/api/iam/change-owner-eligibility`](iam/change-owner-eligibility/route.ts) | [change-owner-eligibility.http.server.ts](handlers/iam/membership/change-owner-eligibility.http.server.ts) | — |
| POST | [`/api/iam/change-team-membership`](iam/change-team-membership/route.ts) | [change-team-membership.http.server.ts](handlers/iam/membership/change-team-membership.http.server.ts) | — |
| GET | [`/api/internal/retry-repository-events`](internal/retry-repository-events/route.ts) | [retry-repository-events.server.ts](../../bootstrap/operations/repository-events/retry-repository-events.server.ts) | — |
| POST | [`/api/line/group-notifications`](line/group-notifications/route.ts) | [group-notifications.http.server.ts](handlers/interaction/group-notifications.http.server.ts) | — |
| POST | [`/api/line/webhook`](line/webhook/route.ts) | [line-webhook.server.ts](../../bootstrap/operations/line-messaging/line-webhook.server.ts) | — |
| POST | [`/api/project/create-project`](project/create-project/route.ts) | [create-project.http.server.ts](handlers/project/project/create-project.http.server.ts) | [project.project.create](../../contexts/project/contracts/operations/project/create-project.contract.ts) |
| POST | [`/api/project/list-my-projects`](project/list-my-projects/route.ts) | [list-my-projects.http.server.ts](handlers/project/project/list-my-projects.http.server.ts) | [project.project.listOwned](../../contexts/project/contracts/operations/project/list-my-projects.contract.ts) |
| POST | [`/api/project/manage-issue-items`](project/manage-issue-items/route.ts) | [manage-issue-items.http.server.ts](handlers/project/project-item/manage-issue-items.http.server.ts) | [project.projectItem.addIssue](../../contexts/project/contracts/operations/project-item/manage-issue-items.contract.ts)、[project.projectItem.removeIssue](../../contexts/project/contracts/operations/project-item/manage-issue-items.contract.ts) |
| POST | [`/api/project/manage`](project/manage/route.ts) | [manage-project.http.server.ts](handlers/project/project/manage-project.http.server.ts) | [project.project.rename](../../contexts/project/contracts/operations/project/manage-project.contract.ts)、[project.project.close](../../contexts/project/contracts/operations/project/manage-project.contract.ts)、[project.project.reopen](../../contexts/project/contracts/operations/project/manage-project.contract.ts)、[project.project.delete](../../contexts/project/contracts/operations/project/manage-project.contract.ts) |
| GET | [`/api/project/read-public-container`](project/read-public-container/route.ts) | [read-public-container.http.server.ts](handlers/project/project/read-public-container.http.server.ts) | [project.project.readPublicSummary](../../contexts/project/contracts/operations/project/read-public-container.contract.ts) |
| GET | [`/api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId}`](repositories/%24ownerId/%24repositoryId/actions/runs/%7B-%24runId%7D/route.ts) | [repository-runs.http.server.ts](handlers/repository/actions/repository-runs.http.server.ts) | — |
| POST | [`/api/repositories/$ownerId/$repositoryId/issues/$issueNumber/comments`](repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/comments/route.ts) | [manage-issue.http.server.ts](handlers/repository/issue/manage-issue.http.server.ts) | — |
| GET | [`/api/repositories/$ownerId/$repositoryId/issues/$issueNumber`](repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/route.ts) | [manage-issue.http.server.ts](handlers/repository/issue/manage-issue.http.server.ts)、[read-issue-resource.http.server.ts](handlers/repository/issue/read-issue-resource.http.server.ts) | — |
| PATCH | [`/api/repositories/$ownerId/$repositoryId/issues/$issueNumber`](repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/route.ts) | [manage-issue.http.server.ts](handlers/repository/issue/manage-issue.http.server.ts)、[read-issue-resource.http.server.ts](handlers/repository/issue/read-issue-resource.http.server.ts) | — |
| GET | [`/api/repositories/$ownerId/$repositoryId/issues/`](repositories/%24ownerId/%24repositoryId/issues/index.ts) | [manage-issue.http.server.ts](handlers/repository/issue/manage-issue.http.server.ts)、[read-issue-resource.http.server.ts](handlers/repository/issue/read-issue-resource.http.server.ts) | — |
| POST | [`/api/repositories/$ownerId/$repositoryId/issues/`](repositories/%24ownerId/%24repositoryId/issues/index.ts) | [manage-issue.http.server.ts](handlers/repository/issue/manage-issue.http.server.ts)、[read-issue-resource.http.server.ts](handlers/repository/issue/read-issue-resource.http.server.ts) | — |
| GET | [`/api/repository/files/download`](repository/files/download/route.ts) | [download-file.http.server.ts](handlers/repository/file/download-file.http.server.ts) | — |
| GET | [`/api/repository/`](repository/index.ts) | [repositories.http.server.ts](handlers/repository/repository/repositories.http.server.ts) | — |
| POST | [`/api/repository/`](repository/index.ts) | [repositories.http.server.ts](handlers/repository/repository/repositories.http.server.ts) | — |
| POST | [`/api/repository/manage-access`](repository/manage-access/route.ts) | [manage-access.http.server.ts](handlers/repository/access/manage-access.http.server.ts) | — |
| POST | [`/api/repository/manage`](repository/manage/route.ts) | [manage-repository.http.server.ts](handlers/repository/repository/manage-repository.http.server.ts) | — |
| GET | [`/api/repository/read-public-container`](repository/read-public-container/route.ts) | [read-public-container.http.server.ts](handlers/repository/repository/read-public-container.http.server.ts) | [repository.readPublicRepositorySummary](../../contexts/repository/contracts/operations/repository/read-public-container.contract.ts) |
| GET | [`/api/tools/$tool`](tools/%24tool/route.ts) | [tool.http.server.ts](handlers/tools/tool.http.server.ts) | — |
| POST | [`/api/tools/$tool`](tools/%24tool/route.ts) | [tool.http.server.ts](handlers/tools/tool.http.server.ts) | — |
| POST | [`/api/user/profile`](user/profile/route.ts) | [user-profile.http.server.ts](handlers/account/profile/user-profile.http.server.ts) | — |

維護流程見 [Operation 開發指南](../../../docs/development/operations.md)。
