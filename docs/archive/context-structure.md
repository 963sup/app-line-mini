# 工作樹目錄結構與責任歸屬

## 範圍與讀法

本次以修改前工作樹為基準，涵蓋 Git 可見且實際存在的原始碼、文件、設定、腳本與測試。排除 Firebase 驗收臨時設定及 Git 忽略的安裝與建置產物。清冊採目錄完整路徑加直屬檔名，搬移表採儲存庫相對路徑。基準 994 個檔案，目標 996 個檔案，既有檔案搬移 434 個。新增兩份目錄治理文件。

## 發現與處置

| 現況問題                                                 | 歸屬依據與實施                                                                                     |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 用例、Port 與輸入轉接器平鋪，操作檔名重複承擔分類        | 按資源生命週期歸入業務模組。Issue、Discussion、Contract Issue Trace 各由來源 Context 保存與變更。  |
| Firestore 的 SDK 轉接與其他 Port 實作混放                | 直接持久化由各 Context 的 adapters/out/firestore 承接。技術 SDK 初始化仍屬 integrations/firebase。 |
| UI 操作與資料查詢入口難以對應業務模組                    | 模組內保存實際 UI 與資料呼叫，對外保留 ui/index.ts 及跨模組查詢鍵。                                |
| 應用組裝同層混合 IAM 存取、Repository 事件與 LINE Worker | 依實際協作用途分組，同步更新 Worker、CLI 與工作流程入口。                                          |
| 測試放置未表達 Emulator 依賴                             | 依 domain、application 和 integration 的驗證對象歸檔。跨領域驗收及工具驗證保留於根 tests。         |

## 架構與保留例外

八個 Context 持續擁有各自的模型、用例、資料與交易。跨域呼叫沿用公開契約。具名伺服器契約保留標記及根入口。TanStack 檔案路由、私有路由元件、生成路由樹依 Router 配置定位。shadcn 的 lib/utils.ts 由 components.json 的 registry alias 決定。Automation 既有 .gitkeep 保留預留層級。共用測試資料位於 fixtures，根設定、CI 與 SDK 部署設定依執行工具的查找規則定位。

## 驗證依據

搬移前後以架構驗證器 AST 輸出的來源與目的路徑套用搬移對照，比對 692 個模組、1716 筆相依、43 筆集合所有權與 710 筆持久化呼叫。Graphify 用於導覽依賴社群，Repomix 封裝來源與契約，TypeScript LSP 核對實際定義及引用。可重複執行的入口為 pnpm check:architecture、pnpm typecheck 與 pnpm verify:full。[新增功能與維護規範](../development/context-structure.md)

Graphify 重建前後由 3,648 節點、10,797 邊、189 個社群變為 3,659 節點、10,812 邊、175 個社群。抽取器在 94 個檔案中沒有取得符號，其中包含型別宣告與測試；社群數量不能直接衡量執行期耦合。可解析的 TypeScript 相依邊另以 AST 核對。

## 修改前完整清冊

```text
./
  .env.example, .firebaserc, .gitignore, .prettierignore, .prettierrc.json, AGENTS.md, README.md, components.json, firebase.json, package.json, playwright.config.ts, pnpm-lock.yaml, pnpm-workspace.yaml, skills-lock.json, tsconfig.json, vercel.json, vite.config.ts
.codex/
  AGENTS.md, config.toml, hooks.json
.github/workflows/
  AGENTS.md, rich-menu.yml
.intent/hooks/
  intent-codex-gate.mjs
docs/architecture/
  account-resource-navigation-assessment.md, app-line-mini-architecture.svg, bounded-context-ports-and-adapters.svg, consistency-review.md, context-mapping-patterns.svg, domain-driven-design-overview.svg, domain-modules.md, hexagonal-architecture-dependency-direction.svg, line-messaging-api-architecture.svg, line-platform-overview.svg, mini-app-layout-consistency.md, organization-insights-implementation-spec.md, packages-implementation-spec.md, repository-insights-ui-spec.md, repository-issues-ui-spec.md, system-architecture-overview.svg
docs/development/
  ast-grep.md, ast.md, context7.md, firebase.md, github.md, graphify.md, liff-mock.md, line.md, nitro.md, openai-docs.md, operations.md, oxlint.md, pnpm.md, prettierrc.md, repomix.md, shadcn.md, skills.md, tanstack.md, typescript-native-lsp.md, typescript.md, vite.md
mocks/
  AGENTS.md
mocks/config/
  mock-mode.d.ts, mock-values.ts
mocks/firebase/
  require-emulators.ts, seed.ts
mocks/fixtures/
  business-workspace.ts, line-api-fixtures.ts, line-sdk-operations.json, line-webhook.ts
mocks/fixtures/line/events/
  .gitkeep
mocks/fixtures/line/flex/
  .gitkeep
mocks/fixtures/line/groups/
  .gitkeep
mocks/fixtures/line/messages/
  .gitkeep
mocks/fixtures/line/rich-menu/
  .gitkeep
mocks/fixtures/line/rooms/
  .gitkeep
mocks/fixtures/line/users/
  .gitkeep
mocks/line/
  start-simulator.ts
mocks/line/messaging/webhook/
  .gitkeep
mocks/line/mini-app/
  init-mock.ts, login.tsx
mocks/line/simulator/
  audience.ts, channel-tokens.ts, liff-apps.ts, line-api-simulator.ts, ports.ts, rich-menu.ts
mocks/line/simulator/chat/
  .gitkeep
mocks/line/simulator/events/
  .gitkeep
mocks/line/simulator/flex/
  .gitkeep
mocks/line/simulator/rich-menu/
  .gitkeep
scripts/
  AGENTS.md, api-route-table.mjs, scaffold-operation.ts
scripts/line/
  rich-menu.ts
src/
  AGENTS.md, README.md
src/app/
  AGENTS.md, README.md, routeTree.gen.ts, router.tsx, start.ts
src/bootstrap/
  AGENTS.md, README.md, access-invitations.functions.ts, access-invitations.server.ts, line-account-registration.server.ts, line-delivery.server.ts, line-firebase-token.server.ts, line-group-notifications.server.ts, line-webhook.server.ts, line-worker-entry.server.ts, line-worker.server.ts, manage-issue.server.ts, repository-attendance.functions.ts, repository-attendance.server.ts, repository-event-bus.server.ts, retry-repository-events.server.ts, rich-menu-render.server.ts, tool-http.server.ts
src/app/devtools/
  tanstack-devtools.tsx
src/app/layouts/
  AGENTS.md, README.md, mini-app-layout.css, mini-app-layout.tsx
src/routes/
  AGENTS.md, README.md, __root.tsx
src/app/routes/_mini-app/
  -account-menu.tsx, -account-tabs.ts, -mini-app-context.ts, -mini-app-shell.tsx, -navigation.tsx, -owner-account-page.tsx, -use-account-selection.ts, index.tsx, route.tsx
src/app/routes/_mini-app/dashboard/
  route.tsx
src/app/routes/_mini-app/enterprises/$enterpriseId/
  route.tsx
src/app/routes/_mini-app/explore/
  route.tsx
src/app/routes/_mini-app/notifications/
  route.tsx
src/app/routes/_mini-app/organizations/$organizationId/
  route.tsx
src/app/pages/_mini-app/profile/
  -profile.tsx, index.tsx, route.tsx
src/app/routes/_mini-app/profile/$accountId/
  route.tsx
src/app/routes/_mini-app/projects/$ownerId/
  index.tsx
src/app/routes/_mini-app/projects/$ownerId/$projectNumber/
  -project-page-context.ts, index.tsx, route.tsx
src/app/routes/_mini-app/projects/$ownerId/$projectNumber/insights/
  route.tsx
src/app/routes/_mini-app/projects/$ownerId/$projectNumber/settings/
  route.tsx
src/app/routes/_mini-app/projects/$ownerId/$projectNumber/views/$viewId/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/
  index.tsx
src/app/pages/_mini-app/repositories/$ownerId/$repositoryId/
  -repository-page-context.ts, index.tsx, route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/actions/
  index.tsx, route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/actions/runs/$runId/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/attendance/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/contracts/
  index.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/contracts/$contractId/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/discussions/
  index.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/discussions/$discussionNumber/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/files/
  index.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/files/$fileId/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/insights/
  -sections.ts, index.tsx, route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/insights/$section/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/issues/
  -issue-page.tsx, index.tsx, route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/issues/$issueNumber/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/labels/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/milestones/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/projects/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/pulse/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/settings/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/views/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/wiki/
  index.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/wiki/$slug/
  route.tsx
src/app/routes/_mini-app/rich-menu/
  route.tsx
src/app/routes/_mini-app/tools/
  index.tsx, route.tsx
src/app/routes/_mini-app/tools/climate/
  route.tsx
src/app/routes/_mini-app/tools/distance/
  route.tsx
src/app/routes/_mini-app/tools/geolocation/
  route.tsx
src/app/routes/_mini-app/tools/recognition/
  route.tsx
src/app/routes/_mini-app/tools/templates/
  route.tsx
src/routes/api/
  README.md
src/app/routes/api/account/list-my-accounts/
  route.ts
src/app/routes/api/account/manage-owners/
  route.ts
src/app/routes/api/account/manage-teams/
  route.ts
src/app/routes/api/account/read-account/
  route.ts
src/app/routes/api/firebase-session/
  route.ts
src/app/routes/api/firebase-token/
  route.ts
src/app/routes/api/iam/change-owner-eligibility/
  route.ts
src/app/routes/api/iam/change-team-membership/
  route.ts
src/app/routes/api/internal/retry-repository-events/
  route.ts
src/app/routes/api/line/group-notifications/
  route.ts
src/app/routes/api/line/webhook/
  route.ts
src/app/routes/api/project/create-project/
  route.ts
src/app/routes/api/project/list-my-projects/
  route.ts
src/app/routes/api/project/manage/
  route.ts
src/app/routes/api/project/manage-issue-items/
  route.ts
src/app/routes/api/project/read-public-container/
  route.ts
src/app/routes/api/repository/
  index.ts
src/app/routes/api/repository/action-runs/
  route.ts
src/app/routes/api/repository/files/download/
  route.ts
src/app/routes/api/repository/list-issues/
  route.ts
src/app/routes/api/repository/manage/
  route.ts
src/app/routes/api/repository/manage-access/
  route.ts
src/app/routes/api/repository/manage-issue/
  route.ts
src/app/routes/api/repository/read-public-container/
  route.ts
src/app/routes/api/tools/$tool/
  route.ts
src/app/routes/api/user/profile/
  route.ts
src/contexts/
  AGENTS.md, README.md
src/contexts/account/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/account/adapters/in/
  firebase-session.http.server.ts, list-my-accounts.http.server.ts, list-my-accounts.input.ts, manage-owners.http.server.ts, manage-owners.input.ts, manage-teams.http.server.ts, manage-teams.input.ts, read-account.http.server.ts, read-account.input.ts, read-governance.functions.ts, read-public-profile.functions.ts, read-public-profile.input.ts, set-follow.functions.ts, set-follow.input.ts, user-profile.http.server.ts
src/contexts/account/adapters/out/
  firestore-achievement.server.ts, firestore-follow.server.ts, firestore-governance.server.ts, firestore-identity-deletions.server.ts, firestore-line-identity.server.ts, firestore-ownership.server.ts, firestore-profile.server.ts, list-my-accounts.server.ts, mark-account-access-change.server.ts, personal-account.server.ts, read-account.server.ts
src/contexts/account/application/commands/
  delete-firebase-identity.ts, evaluate-issue-achievement.ts, manage-owners.ts, manage-teams.ts, set-follow.ts
src/contexts/account/application/ports/out/
  list-my-accounts.ts, manage-owners.ts, manage-teams.ts, read-account.ts, read-public-profile.ts, set-follow.ts
src/contexts/account/application/queries/
  list-my-accounts.ts, read-account.ts, read-public-profile.ts, visible-teams.ts
src/contexts/account/application/services/
  ownership.ts
src/contexts/account/composition/
  collaboration.server.ts, enterprise-organizations.server.ts, firebase-session.server.ts, identity-deletion.server.ts, line-identity.server.ts, list-my-accounts.server.ts, manage-owners.server.ts, manage-teams.server.ts, ownership-store.server.ts, ownership.server.ts, principal.server.ts, read-account.server.ts, read-governance.server.ts, read-public-profile.server.ts, set-follow.server.ts, teams.server.ts, user-profile.server.ts
src/contexts/account/contracts/
  account-selection.ts, index.ts, ownership-input.ts
src/contexts/account/domain/achievement/
  issue-achievement.ts
src/contexts/account/domain/follow/
  AGENTS.md, follow.ts
src/contexts/account/domain/ownership/
  ownership.ts
src/contexts/account/domain/team/
  parent-team.ts
src/contexts/account/tests/application/
  list-my-accounts.test.ts, manage-owners.test.ts, manage-teams.test.ts, read-account.test.ts, read-public-profile.test.ts, set-follow.test.ts
src/contexts/account/ui/
  account-directory.ts, account-governance.tsx, account-management.tsx, account-switcher.tsx, achievements.tsx, create-owner-account.tsx, governance-panels.ts, index.ts, personal-profile.tsx, public-profile.tsx, query-keys.ts, sidebar-account.tsx, team-option-labels.ts, team-settings.tsx
src/contexts/automation/
  AGENTS.md, CONTEXT.md, language.md
src/contexts/automation/adapters/in/
  .gitkeep
src/contexts/automation/adapters/out/
  .gitkeep
src/contexts/automation/application/commands/
  .gitkeep
src/contexts/automation/application/event-handlers/
  .gitkeep
src/contexts/automation/application/ports/in/
  .gitkeep
src/contexts/automation/application/ports/out/
  .gitkeep
src/contexts/automation/application/queries/
  .gitkeep
src/contexts/automation/composition/
  .gitkeep
src/contexts/automation/contracts/
  .gitkeep
src/contexts/automation/domain/
  .gitkeep
src/contexts/automation/tests/application/
  .gitkeep
src/contexts/automation/tests/contract/
  .gitkeep
src/contexts/automation/tests/domain/
  .gitkeep
src/contexts/automation/tests/integration/
  .gitkeep
src/contexts/automation/ui/
  .gitkeep
src/contexts/contract/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/contract/adapters/in/
  manage-issue-traces.functions.ts, manage-issue-traces.input.ts, read-contracts.functions.ts, read-contracts.input.ts, recognition.http.server.ts, write-contract.functions.ts, write-contract.input.ts
src/contexts/contract/adapters/out/
  firestore-contract-records.server.ts, firestore-contract.server.ts, recognition.server.ts
src/contexts/contract/application/commands/
  manage-issue-traces.ts, write-contract.ts
src/contexts/contract/application/ports/out/
  manage-issue-traces.ts, read-contracts.ts, write-contract.ts
src/contexts/contract/application/queries/
  read-contracts.ts
src/contexts/contract/composition/
  manage-issue-traces.server.ts, read-contracts.server.ts, recognition.server.ts, repository-dependencies.server.ts, write-contract.server.ts
src/contexts/contract/contracts/
  contract-document.ts, index.ts
src/contexts/contract/domain/baseline/
  baseline.ts
src/contexts/contract/domain/contract/
  contract.ts
src/contexts/contract/domain/contract-item/
  AGENTS.md, contract-item.ts
src/contexts/contract/domain/evidence/
  evidence.ts
src/contexts/contract/tests/application/
  manage-issue-traces.test.ts, read-contracts.test.ts, write-contract.test.ts
src/contexts/contract/ui/
  contract-injection.tsx, contract-item-traces.tsx, index.ts, query-keys.ts, recognition-tool.tsx, repository-contracts.tsx
src/contexts/explore/
  AGENTS.md, CONTEXT.md, language.md
src/contexts/explore/adapters/in/
  search-resources.functions.ts, search-resources.input.ts
src/contexts/explore/application/ports/out/
  search-resources.ts
src/contexts/explore/application/queries/
  search-resources.ts
src/contexts/explore/composition/
  search-resources.server.ts
src/contexts/explore/contracts/
  index.ts
src/contexts/explore/domain/search/
  matching.ts
src/contexts/explore/tests/application/
  search-resources.test.ts
src/contexts/explore/ui/
  index.ts, search-resources.tsx
src/contexts/explore/ui/collections/
  AGENTS.md
src/contexts/explore/ui/topics/
  AGENTS.md
src/contexts/explore/ui/trending/
  AGENTS.md
src/contexts/iam/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/iam/adapters/in/
  change-owner-eligibility.http.server.ts, change-owner-eligibility.input.ts, change-team-membership.http.server.ts, change-team-membership.input.ts, read-members.functions.ts
src/contexts/iam/adapters/out/
  firestore-invitations.server.ts
src/contexts/iam/application/commands/
  access-invitation.ts, change-owner-eligibility.ts, change-team-membership.ts
src/contexts/iam/application/ports/out/
  change-owner-eligibility.ts, change-team-membership.ts, invitation-repositories.ts
src/contexts/iam/application/queries/
  read-members.ts
src/contexts/iam/composition/
  account-access.server.ts, change-owner-eligibility.server.ts, change-team-membership.server.ts, invitations.server.ts, read-members.server.ts, resource-owner-access.server.ts
src/contexts/iam/contracts/
  index.ts
src/contexts/iam/domain/authorization/
  can-enter-account.ts, can-enter-team.ts, can-read-account.ts, can-read-repository.ts, effective-owner.ts
src/contexts/iam/domain/grant/
  access-invitation.ts
src/contexts/iam/domain/membership/
  owner-eligibility.ts
src/contexts/iam/tests/
  can-read-account.test.ts
src/contexts/iam/tests/application/
  change-owner-eligibility.test.ts, change-team-membership.test.ts
src/contexts/iam/ui/
  access-invitations.tsx, index.ts, invitation-panel.ts, members.tsx, mini-app-access.tsx, mini-app-session.ts, query-keys.ts, sign-out-button.tsx
src/contexts/notification/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/notification/adapters/in/
  read-inbox.functions.ts, read-inbox.input.ts, set-notice-state.contract.ts, set-notice-state.functions.ts, set-notice-state.input.ts
src/contexts/notification/adapters/out/
  firestore-inbox.server.ts, firestore-line-group-bindings.server.ts
src/contexts/notification/application/commands/
  manage-line-group.ts, set-notice-state.ts
src/contexts/notification/application/event-handlers/
  line-group-issue-closed.ts
src/contexts/notification/application/ports/out/
  line-group-notifications.ts, read-inbox.ts, set-notice-state.ts
src/contexts/notification/application/queries/
  read-inbox.ts
src/contexts/notification/composition/
  line-group-bindings.server.ts, read-inbox.server.ts, remove-assignment-notices.server.ts, set-notice-state.server.ts
src/contexts/notification/contracts/
  index.ts
src/contexts/notification/domain/delivery/
  group-delivery.ts
src/contexts/notification/domain/group-binding/
  group-binding.ts
src/contexts/notification/domain/inbox/
  notice-state.ts
src/contexts/notification/tests/application/
  read-inbox.test.ts, set-notice-state.test.ts
src/contexts/notification/ui/
  index.ts, line-group-notifications.tsx, notification-inbox.tsx
src/contexts/project/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/project/adapters/in/
  convert-draft-issue.functions.ts, convert-draft-issue.input.ts, create-draft-issue.functions.ts, create-draft-issue.input.ts, create-project.functions.ts, create-project.http.server.ts, create-project.input.ts, list-my-projects.functions.ts, list-my-projects.http.server.ts, list-my-projects.input.ts, manage-issue-items.functions.ts, manage-issue-items.http.server.ts, manage-issue-items.input.ts, manage-project.functions.ts, manage-project.http.server.ts, manage-project.input.ts, manage-repository-links.functions.ts, manage-repository-links.input.ts, manage-views.functions.ts, manage-views.input.ts, read-public-container.functions.ts, read-public-container.http.server.ts, read-public-container.input.ts, set-item-archived.functions.ts, set-item-archived.input.ts, set-visibility.functions.ts, set-visibility.input.ts
src/contexts/project/adapters/out/
  firestore-project.server.ts, firestore-repository-links.server.ts
src/contexts/project/application/commands/
  convert-draft-issue.ts, create-draft-issue.ts, manage-issue-items.ts, manage-repository-links.ts, manage-views.ts, set-item-archived.ts, set-visibility.ts
src/contexts/project/application/ports/out/
  convert-draft-issue.ts, create-draft-issue.ts, list-my-projects.ts, manage-issue-items.ts, manage-repository-links.ts, manage-views.ts, set-item-archived.ts, set-visibility.ts
src/contexts/project/application/queries/
  list-my-projects.ts, read-public-container.ts
src/contexts/project/composition/
  collaboration.server.ts, convert-draft-issue.server.ts, create-draft-issue.server.ts, create-project.server.ts, list-my-projects.server.ts, manage-issue-items.server.ts, manage-project.server.ts, manage-repository-links.server.ts, manage-views.server.ts, read-public-container.server.ts, repository-links.server.ts, set-item-archived.server.ts, set-visibility.server.ts
src/contexts/project/domain/project/
  project.ts
src/contexts/project/domain/project-item/
  AGENTS.md, project-item.ts
src/contexts/project/domain/project-view/
  project-view.ts
src/contexts/project/domain/repository-link/
  repository-link.ts
src/contexts/project/tests/application/
  convert-draft-issue.test.ts, create-draft-issue.test.ts, list-my-projects.test.ts, manage-issue-items.test.ts, manage-repository-links.test.ts, manage-views.test.ts, project-lifecycle.test.ts, read-public-container.test.ts, set-item-archived.test.ts, set-visibility.test.ts
src/contexts/project/ui/
  add-issue-to-project.tsx, convert-draft-issue.tsx, create-draft-issue.tsx, create-project-form.tsx, index.ts, item-archive-button.tsx, owner-projects.tsx, project-items.tsx, project-queries.ts, project-settings.tsx, project-views.tsx, query-keys.ts, repository-project-links.tsx, sidebar-projects.tsx
src/contexts/project/ui/views/board/
  AGENTS.md
src/contexts/project/ui/views/roadmap/
  AGENTS.md
src/contexts/project/ui/views/table/
  AGENTS.md
src/contexts/repository/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/repository/adapters/in/
  action-runs.http.server.ts, download-file.http.server.ts, label-target.ts, list-issues.http.server.ts, list-issues.input.ts, list-repositories.functions.ts, manage-access.http.server.ts, manage-access.input.ts, manage-discussions.functions.ts, manage-discussions.input.ts, manage-issue-evidence.functions.ts, manage-issue-evidence.input.ts, manage-issue-relations.functions.ts, manage-issue-relations.input.ts, manage-issue.http.server.ts, manage-issue.input.ts, manage-labels.functions.ts, manage-labels.input.ts, manage-milestones.functions.ts, manage-milestones.input.ts, manage-repository.http.server.ts, read-actions-usage.contract.ts, read-actions-usage.functions.ts, read-actions-usage.test.ts, read-discussions.functions.ts, read-discussions.input.ts, read-files.functions.ts, read-files.input.ts, read-labels.functions.ts, read-labels.input.ts, read-milestones.functions.ts, read-milestones.input.ts, read-public-container.contract.ts, read-public-container.functions.ts, read-public-container.http.server.ts, read-public-container.test.ts, read-pulse.functions.ts, read-stars.functions.ts, read-stars.input.ts, read-wiki.functions.ts, read-wiki.input.ts, recognize-issue-template.functions.ts, rename-wiki.functions.ts, rename-wiki.input.ts, repositories.http.server.ts, revise-wiki.functions.ts, revise-wiki.input.ts, set-star.functions.ts, set-star.input.ts, set-visibility.functions.ts, set-visibility.input.ts, transfer-repository.functions.ts, transfer-repository.input.ts, write-file.functions.ts, write-file.input.ts
src/contexts/repository/adapters/out/
  account-owner.ts, firestore-access.server.ts, firestore-action-run.server.ts, firestore-attendance.server.ts, firestore-classifications.server.ts, firestore-discussions.server.ts, firestore-event-bus.server.ts, firestore-files.server.ts, firestore-issue.server.ts, firestore-pulse.server.ts, firestore-relations.server.ts, firestore-repository.server.ts, firestore-stars.server.ts, firestore-wiki.server.ts
src/contexts/repository/application/commands/
  manage-access.ts, manage-discussions.ts, manage-issue-evidence.ts, manage-issue-relations.ts, manage-issue.ts, manage-labels.ts, manage-milestones.ts, rename-wiki.ts, revise-wiki.ts, set-star.ts, set-visibility.ts, transfer-repository.ts, write-file.ts
src/contexts/repository/application/ports/out/
  list-issues.ts, manage-access.ts, manage-discussions.ts, manage-issue-evidence.ts, manage-issue-relations.ts, manage-issue.ts, manage-labels.ts, manage-milestones.ts, named-access.ts, read-action-runs.ts, read-discussions.ts, read-files.ts, read-labels.ts, read-milestones.ts, read-stars.ts, read-wiki.ts, rename-wiki.ts, revise-wiki.ts, set-star.ts, set-visibility.ts, transfer-repository.ts, write-file.ts
src/contexts/repository/application/queries/
  list-issues.ts, read-action-runs.ts, read-discussions.ts, read-files.ts, read-labels.ts, read-milestones.ts, read-public-container.ts, read-stars.ts, read-wiki.ts, select-issue-view.ts
src/contexts/repository/composition/
  access.server.ts, action-runs.server.ts, attendance.server.ts, collaboration.server.ts, download-file.server.ts, invitation-access.server.ts, list-issues.server.ts, manage-access.server.ts, manage-discussions.server.ts, manage-issue-evidence.server.ts, manage-issue-relations.server.ts, manage-issue.server.ts, manage-labels.server.ts, manage-milestones.server.ts, manage-repository.server.ts, read-actions-usage.server.ts, read-discussions.server.ts, read-files.server.ts, read-labels.server.ts, read-milestones.server.ts, read-public-container.server.ts, read-pulse.server.ts, read-stars.server.ts, read-wiki.server.ts, rename-wiki.server.ts, repositories.server.ts, revise-wiki.server.ts, set-star.server.ts, set-visibility.server.ts, transfer-repository.server.ts, write-file.server.ts
src/contexts/repository/contracts/
  attendance.ts, index.ts
src/contexts/repository/domain/actions/
  AGENTS.md, workflows.ts
src/contexts/repository/domain/attendance/
  check-out.ts
src/contexts/repository/domain/discussion/
  discussion.ts
src/contexts/repository/domain/file/
  AGENTS.md, file.ts
src/contexts/repository/domain/issue/
  AGENTS.md, issue.ts, mentions.ts, relations.ts
src/contexts/repository/domain/label/
  label.ts
src/contexts/repository/domain/milestone/
  milestone.ts
src/contexts/repository/domain/pulse/
  AGENTS.md, pulse.ts
src/contexts/repository/domain/repository/
  repository.ts
src/contexts/repository/domain/star/
  AGENTS.md
src/contexts/repository/domain/wiki/
  wiki.ts
src/contexts/repository/tests/application/
  list-issues.test.ts, manage-access.test.ts, manage-discussions.test.ts, manage-issue-evidence.test.ts, manage-issue-relations.test.ts, manage-issue.test.ts, manage-labels.test.ts, manage-milestones.test.ts, read-discussions.test.ts, read-files.test.ts, read-labels.test.ts, read-milestones.test.ts, read-public-container.test.ts, read-pulse.test.ts, read-stars.test.ts, read-wiki.test.ts, rename-wiki.test.ts, revise-wiki.test.ts, select-issue-view.test.ts, set-star.test.ts, set-visibility.test.ts, transfer-repository.test.ts, write-file.test.ts
src/contexts/repository/tests/domain/
  repository.test.ts, resources.test.ts
src/contexts/repository/tests/fixtures/
  repository-resources.ts
src/contexts/repository/ui/
  actions-usage.tsx, index.ts, issue-evidence.tsx, issue-queries.ts, issue-relations.tsx, issue-templates.tsx, named-access.tsx, profile-repositories.tsx, pulse-chart.tsx, query-keys.ts, repository-access.tsx, repository-actions.tsx, repository-attendance.tsx, repository-directory.tsx, repository-discussions.tsx, repository-files.tsx, repository-issues.css, repository-issues.tsx, repository-labels.tsx, repository-milestones.tsx, repository-pulse.tsx, repository-queries.ts, repository-settings.tsx, repository-stars.tsx, repository-wiki.tsx, settings-panel.ts, sidebar-repositories.tsx
src/infrastructure/
  AGENTS.md, README.md
src/core/operation/
  README.md, operation.ts
src/infrastructure/http/errors/
  failure-text.ts
src/infrastructure/http/middleware/
  server-function-middleware.ts
src/infrastructure/http/request/
  operation.ts, upstream.server.ts
src/infrastructure/http/response/
  json-endpoint.server.ts, private-json.server.ts
src/infrastructure/messaging/command-bus/
  .gitkeep, lease-heartbeat.server.ts
src/infrastructure/messaging/event-bus/
  .gitkeep
src/infrastructure/messaging/message-bus/
  .gitkeep
src/infrastructure/persistence/
  transaction-scope.ts
src/infrastructure/integrations/
  AGENTS.md, README.md
src/infrastructure/integrations/cwa/
  climate.http.server.ts, forecast.server.ts, ui.tsx
src/infrastructure/integrations/firebase/
  AGENTS.md, README.md
src/infrastructure/integrations/firebase/admin/
  app.server.ts
src/infrastructure/integrations/firebase/admin/auth/
  identity.server.ts
src/infrastructure/integrations/firebase/admin/firestore/
  firestore.server.ts, transaction-scope.server.ts
src/infrastructure/integrations/firebase/client/
  app.browser.ts, emulator.browser.ts
src/infrastructure/integrations/firebase/client/auth/
  auth.browser.ts
src/infrastructure/integrations/firebase/client/firestore/
  collection.browser.ts, firestore.browser.ts
src/infrastructure/integrations/firebase/deployment/firestore/
  firestore.indexes.json, firestore.rules
src/infrastructure/integrations/firebase/deployment/storage/
  storage.rules
src/infrastructure/integrations/firebase/emulators/
  address.ts, run.sh
src/infrastructure/integrations/firebase/server/
  workload-identity.server.ts
src/infrastructure/integrations/firebase/server/storage/
  objects.server.ts
src/infrastructure/integrations/geolocation/
  ui.tsx
src/infrastructure/integrations/google-maps/
  coordinates.ts, distance-map.server.ts, distance.http.server.ts, ui.tsx
src/infrastructure/integrations/line/
  AGENTS.md, README.md, index.ts
src/infrastructure/integrations/line/authentication/
  channel-token.server.ts, verify-id-token.server.ts
src/infrastructure/integrations/line/config/
  api-origin.server.ts, required-env.server.ts
src/infrastructure/integrations/line/messaging/
  client.server.ts, config.server.ts
src/infrastructure/integrations/line/messaging/actions/
  rich-menu-switch.ts
src/infrastructure/integrations/line/messaging/chat/
  command.server.ts
src/infrastructure/integrations/line/messaging/delivery/
  outbox.server.ts, reply.server.ts
src/infrastructure/integrations/line/messaging/events/
  events.ts
src/infrastructure/integrations/line/messaging/group/
  group-events.ts
src/infrastructure/integrations/line/messaging/inbox/
  inbox.server.ts
src/infrastructure/integrations/line/messaging/messages/
  confirmation.ts
src/infrastructure/integrations/line/messaging/messages/flex/
  bubble.ts
src/infrastructure/integrations/line/messaging/rich-menu/
  AGENTS.md, artwork.ts, grid.ts, manage-menu.server.ts, native-menu.ts, publish-grid.server.ts, publish-native.server.ts, render.server.ts, rich-menu.json
src/infrastructure/integrations/line/messaging/rich-menu/ui/
  export-image.ts, index.ts, rich-menu-editor.tsx, rich-menu-preview.tsx, rich-menu-tile-fields.tsx
src/infrastructure/integrations/line/messaging/webhook/
  payload.ts, receive.server.ts, signed-body.server.ts
src/infrastructure/integrations/line/liff/
  admin.server.ts, initialize.ts, messaging.ts, session.ts, sharing.ts
src/infrastructure/integrations/line/login/
  config.server.ts, profile.server.ts
src/infrastructure/integrations/line/mini-app/
  config.server.ts, url.ts
src/infrastructure/integrations/line/mini-app/service-message/
  client.server.ts, notification-sessions.server.ts
src/infrastructure/integrations/openai/
  issue-template-recognition.server.ts, recognition.server.ts
src/shadcn/
  AGENTS.md, README.md, styles.css
src/shadcn/components/ui/
  accordion.tsx, alert-dialog.tsx, alert.tsx, aspect-ratio.tsx, attachment.tsx, avatar.tsx, badge.tsx, breadcrumb.tsx, bubble.tsx, button-group.tsx, button.tsx, calendar.tsx, card.tsx, carousel.tsx, chart.tsx, checkbox.tsx, code-block.tsx, collapsible.tsx, combobox.tsx, command.tsx, context-menu.tsx, dialog.tsx, direction.tsx, drawer.tsx, dropdown-menu.tsx, empty.tsx, field.tsx, hover-card.tsx, input-group.tsx, input-otp.tsx, input.tsx, item.tsx, kbd.tsx, label.tsx, marker.tsx, menubar.tsx, message-scroller.tsx, message.tsx, native-select.tsx, navigation-menu.tsx, pagination.tsx, popover.tsx, progress.tsx, questionnaire.tsx, radio-group.tsx, resizable.tsx, scroll-area.tsx, select.tsx, separator.tsx, sheet.tsx, sidebar.tsx, skeleton.tsx, slider.tsx, spinner.tsx, switch.tsx, table.tsx, tabs.tsx, textarea.tsx, toast.tsx, toggle-group.tsx, toggle.tsx, tooltip.tsx, trace.tsx
src/shadcn/hooks/
  use-highlighted-code.ts, use-mobile.ts
src/shadcn/lib/
  highlighter.tsx, utils.ts
tests/
  AGENTS.md, rich-menu-publish.test.ts, workspace-query-scopes.test.ts
tests/architecture/
  architecture.ts, boundaries.test.mjs, context-boundaries.ts, lifecycle.test.mjs, module-graph.ts, resource-model-spec.test.mjs, scaffold-operation.test.mjs, source-ast.test.mjs
tests/browser/
  attendance.spec.ts, external-tools.spec.ts, geolocation.spec.ts, line-group-notifications.spec.ts, named-access.spec.ts, profile.spec.ts, projects.spec.ts, repositories.spec.ts, repository-access.spec.ts, repository-issues.spec.ts, resource-lifecycle.spec.ts, rich-menu.spec.ts, session.spec.ts, team-switcher.spec.ts, workspace-navigation.spec.ts
tests/contract/
  line-adapters.test.mjs, line-api-contract.test.ts, line-auth.test.ts, platform-auth.test.ts
tests/firebase/
  line-identity.spec.ts, playwright.config.ts, projects.spec.ts
tests/integration/
  access-invitations.test.ts, account-selection.test.ts, actions-usage.test.ts, attendance.test.ts, business-workspace.test.ts, client-bundle.ts, contract-injection.test.ts, discussion-issue-contract.test.ts, external-tools.test.ts, issue-achievement.test.ts, line-group-notifications.test.ts, notification-inbox.test.ts, ownership.test.ts, repository-lifecycle.test.ts, repository-named-access.test.ts, resource-lifecycle.test.ts, retry-repository-events.test.ts, team-membership.test.ts, ui-boundaries.test.ts, verification.test.mjs, webhook.test.ts, worker.test.ts
tests/rich-menu-render/
  playwright.config.ts, render.spec.ts
tests/support/
  browser-firebase.ts, firebase-auth.ts, firestore.ts, node-suite.ts
tools/line/
  dev.ts
```

## 目標與實施後完整清冊

此清冊已納入並行工作更新的治理文件，共 1002 個檔案。

```text
./
  .env.example, .firebaserc, .gitignore, .prettierignore, .prettierrc.json, AGENTS.md, README.md, components.json, firebase.json, package.json, playwright.config.ts, pnpm-lock.yaml, pnpm-workspace.yaml, skills-lock.json, tsconfig.json, vercel.json, vite.config.ts
.codex/
  AGENTS.md, config.toml, hooks.json
.github/
  AGENTS.md
.github/workflows/
  AGENTS.md, rich-menu.yml
.intent/hooks/
  intent-codex-gate.mjs
docs/
  AGENTS.md
docs/architecture/
  AGENTS.md, account-resource-navigation-assessment.md, app-line-mini-architecture.svg, bounded-context-ports-and-adapters.svg, consistency-review.md, context-mapping-patterns.svg, context-structure.md, domain-driven-design-overview.svg, domain-modules.md, hexagonal-architecture-dependency-direction.svg, line-messaging-api-architecture.svg, line-platform-overview.svg, mini-app-layout-consistency.md, organization-insights-implementation-spec.md, packages-implementation-spec.md, repository-insights-ui-spec.md, repository-issues-ui-spec.md, system-architecture-overview.svg
docs/development/
  AGENTS.md, ast-grep.md, ast.md, context-structure.md, context7.md, firebase.md, github.md, graphify.md, liff-mock.md, line.md, nitro.md, openai-docs.md, operations.md, oxlint.md, pnpm.md, prettierrc.md, repomix.md, shadcn.md, skills.md, tanstack.md, typescript-native-lsp.md, typescript.md, vite.md
mocks/
  AGENTS.md
mocks/config/
  mock-mode.d.ts, mock-values.ts
mocks/firebase/
  require-emulators.ts, seed.ts
mocks/fixtures/
  business-workspace.ts, line-api-fixtures.ts, line-sdk-operations.json, line-webhook.ts
mocks/fixtures/line/events/
  .gitkeep
mocks/fixtures/line/flex/
  .gitkeep
mocks/fixtures/line/groups/
  .gitkeep
mocks/fixtures/line/messages/
  .gitkeep
mocks/fixtures/line/rich-menu/
  .gitkeep
mocks/fixtures/line/rooms/
  .gitkeep
mocks/fixtures/line/users/
  .gitkeep
mocks/line/
  start-simulator.ts
mocks/line/messaging/webhook/
  .gitkeep
mocks/line/mini-app/
  init-mock.ts, login.tsx
mocks/line/simulator/
  audience.ts, channel-tokens.ts, liff-apps.ts, line-api-simulator.ts, ports.ts, rich-menu.ts
mocks/line/simulator/chat/
  .gitkeep
mocks/line/simulator/events/
  .gitkeep
mocks/line/simulator/flex/
  .gitkeep
mocks/line/simulator/rich-menu/
  .gitkeep
scripts/
  AGENTS.md, api-route-table.mjs, scaffold-operation.ts
scripts/line/
  rich-menu.ts
src/
  AGENTS.md, README.md
src/app/
  AGENTS.md, README.md, routeTree.gen.ts, router.tsx, start.ts
src/bootstrap/
  AGENTS.md, README.md
src/app/composition/access/
  access-invitations.functions.ts, access-invitations.server.ts
src/app/composition/attendance/
  repository-attendance.functions.ts, repository-attendance.server.ts
src/app/composition/issue/
  manage-issue.server.ts
src/app/composition/line-identity/
  line-account-registration.server.ts, line-firebase-token.server.ts
src/app/composition/line-messaging/
  line-delivery.server.ts, line-group-notifications.server.ts, line-webhook.server.ts, line-worker-entry.server.ts, line-worker.server.ts
src/app/composition/repository-events/
  repository-event-bus.server.ts, retry-repository-events.server.ts
src/app/composition/rich-menu/
  rich-menu-render.server.ts
src/app/composition/tools/
  tool-http.server.ts
src/app/devtools/
  tanstack-devtools.tsx
src/app/layouts/
  AGENTS.md, README.md, mini-app-layout.css, mini-app-layout.tsx
src/routes/
  AGENTS.md, README.md, __root.tsx
src/app/routes/_mini-app/
  -account-menu.tsx, -account-tabs.ts, -mini-app-context.ts, -mini-app-shell.tsx, -navigation.tsx, -owner-account-page.tsx, -use-account-selection.ts, index.tsx, route.tsx
src/app/routes/_mini-app/dashboard/
  route.tsx
src/app/routes/_mini-app/enterprises/$enterpriseId/
  route.tsx
src/app/routes/_mini-app/explore/
  route.tsx
src/app/routes/_mini-app/notifications/
  route.tsx
src/app/routes/_mini-app/organizations/$organizationId/
  route.tsx
src/app/pages/_mini-app/profile/
  -profile.tsx, AGENTS.md, index.tsx, route.tsx
src/app/routes/_mini-app/profile/$accountId/
  route.tsx
src/app/routes/_mini-app/projects/$ownerId/
  index.tsx
src/app/routes/_mini-app/projects/$ownerId/$projectNumber/
  -project-page-context.ts, index.tsx, route.tsx
src/app/routes/_mini-app/projects/$ownerId/$projectNumber/insights/
  route.tsx
src/app/routes/_mini-app/projects/$ownerId/$projectNumber/settings/
  route.tsx
src/app/routes/_mini-app/projects/$ownerId/$projectNumber/views/$viewId/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/
  index.tsx
src/app/pages/_mini-app/repositories/$ownerId/$repositoryId/
  -repository-page-context.ts, AGENTS.md, index.tsx, route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/actions/
  index.tsx, route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/actions/runs/$runId/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/attendance/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/contracts/
  index.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/contracts/$contractId/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/discussions/
  index.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/discussions/$discussionNumber/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/files/
  index.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/files/$fileId/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/insights/
  -sections.ts, index.tsx, route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/insights/$section/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/issues/
  -issue-page.tsx, index.tsx, route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/issues/$issueNumber/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/labels/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/milestones/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/projects/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/pulse/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/settings/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/views/
  route.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/wiki/
  index.tsx
src/app/routes/_mini-app/repositories/$ownerId/$repositoryId/wiki/$slug/
  route.tsx
src/app/routes/_mini-app/rich-menu/
  route.tsx
src/app/routes/_mini-app/tools/
  index.tsx, route.tsx
src/app/routes/_mini-app/tools/climate/
  route.tsx
src/app/routes/_mini-app/tools/distance/
  route.tsx
src/app/routes/_mini-app/tools/geolocation/
  route.tsx
src/app/routes/_mini-app/tools/recognition/
  route.tsx
src/app/routes/_mini-app/tools/templates/
  route.tsx
src/routes/api/
  AGENTS.md, README.md
src/app/routes/api/account/list-my-accounts/
  route.ts
src/app/routes/api/account/manage-owners/
  route.ts
src/app/routes/api/account/manage-teams/
  route.ts
src/app/routes/api/account/read-account/
  route.ts
src/app/routes/api/firebase-session/
  route.ts
src/app/routes/api/firebase-token/
  route.ts
src/app/routes/api/iam/change-owner-eligibility/
  route.ts
src/app/routes/api/iam/change-team-membership/
  route.ts
src/app/routes/api/internal/retry-repository-events/
  route.ts
src/app/routes/api/line/group-notifications/
  route.ts
src/app/routes/api/line/webhook/
  route.ts
src/app/routes/api/project/create-project/
  route.ts
src/app/routes/api/project/list-my-projects/
  route.ts
src/app/routes/api/project/manage/
  route.ts
src/app/routes/api/project/manage-issue-items/
  route.ts
src/app/routes/api/project/read-public-container/
  route.ts
src/app/routes/api/repository/
  index.ts
src/app/routes/api/repository/action-runs/
  route.ts
src/app/routes/api/repository/files/download/
  route.ts
src/app/routes/api/repository/list-issues/
  route.ts
src/app/routes/api/repository/manage/
  route.ts
src/app/routes/api/repository/manage-access/
  route.ts
src/app/routes/api/repository/manage-issue/
  route.ts
src/app/routes/api/repository/read-public-container/
  route.ts
src/app/routes/api/tools/$tool/
  route.ts
src/app/routes/api/user/profile/
  route.ts
src/contexts/
  AGENTS.md, README.md
src/contexts/account/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/account/adapters/in/directory/
  list-my-accounts.http.server.ts, list-my-accounts.input.ts, read-account.http.server.ts, read-account.input.ts
src/contexts/account/adapters/in/follow/
  set-follow.functions.ts, set-follow.input.ts
src/contexts/account/adapters/in/governance/
  read-governance.functions.ts
src/contexts/account/adapters/in/identity/
  firebase-session.http.server.ts
src/contexts/account/adapters/in/ownership/
  manage-owners.http.server.ts, manage-owners.input.ts
src/contexts/account/adapters/in/profile/
  read-public-profile.functions.ts, read-public-profile.input.ts, user-profile.http.server.ts
src/contexts/account/adapters/in/team/
  manage-teams.http.server.ts, manage-teams.input.ts
src/contexts/account/adapters/out/directory/
  read-account.server.ts
src/contexts/account/adapters/out/firestore/
  achievement.server.ts, follow.server.ts, governance.server.ts, identity-deletions.server.ts, line-identity.server.ts, list-my-accounts.server.ts, mark-account-access-change.server.ts, ownership.server.ts, personal-account.server.ts, profile.server.ts
src/contexts/account/application/commands/achievement/
  evaluate-issue-achievement.ts
src/contexts/account/application/commands/follow/
  set-follow.ts
src/contexts/account/application/commands/identity/
  delete-firebase-identity.ts
src/contexts/account/application/commands/ownership/
  manage-owners.ts
src/contexts/account/application/commands/team/
  manage-teams.ts
src/contexts/account/application/ports/out/directory/
  list-my-accounts.ts, read-account.ts
src/contexts/account/application/ports/out/follow/
  set-follow.ts
src/contexts/account/application/ports/out/ownership/
  manage-owners.ts
src/contexts/account/application/ports/out/profile/
  read-public-profile.ts
src/contexts/account/application/ports/out/team/
  manage-teams.ts
src/contexts/account/application/queries/directory/
  list-my-accounts.ts, read-account.ts
src/contexts/account/application/queries/profile/
  read-public-profile.ts
src/contexts/account/application/queries/team/
  visible-teams.ts
src/contexts/account/application/services/ownership/
  ownership.ts
src/contexts/account/composition/
  collaboration.server.ts, enterprise-organizations.server.ts, identity-deletion.server.ts, line-identity.server.ts, ownership.server.ts, principal.server.ts, teams.server.ts
src/contexts/account/composition/directory/
  list-my-accounts.server.ts, read-account.server.ts
src/contexts/account/composition/follow/
  set-follow.server.ts
src/contexts/account/composition/governance/
  read-governance.server.ts
src/contexts/account/composition/identity/
  firebase-session.server.ts
src/contexts/account/composition/ownership/
  manage-owners.server.ts, ownership-store.server.ts
src/contexts/account/composition/profile/
  read-public-profile.server.ts, user-profile.server.ts
src/contexts/account/composition/team/
  manage-teams.server.ts
src/contexts/account/contracts/
  account-selection.ts, index.ts, ownership-input.ts
src/contexts/account/domain/achievement/
  issue-achievement.ts
src/contexts/account/domain/follow/
  AGENTS.md, follow.ts
src/contexts/account/domain/ownership/
  ownership.ts
src/contexts/account/domain/team/
  parent-team.ts
src/contexts/account/tests/application/directory/
  list-my-accounts.test.ts, read-account.test.ts
src/contexts/account/tests/application/ownership/
  manage-owners.test.ts
src/contexts/account/tests/application/profile/
  read-public-profile.test.ts
src/contexts/account/tests/application/team/
  manage-teams.test.ts
src/contexts/account/tests/integration/follow/
  set-follow.test.ts
src/contexts/account/ui/
  index.ts, query-keys.ts
src/contexts/account/ui/achievement/
  achievements.tsx
src/contexts/account/ui/directory/
  account-directory.ts, account-switcher.tsx, sidebar-account.tsx
src/contexts/account/ui/governance/
  account-governance.tsx, governance-panels.ts
src/contexts/account/ui/ownership/
  account-management.tsx, create-owner-account.tsx
src/contexts/account/ui/profile/
  personal-profile.tsx, public-profile.tsx
src/contexts/account/ui/team/
  team-option-labels.ts, team-settings.tsx
src/contexts/automation/
  AGENTS.md, CONTEXT.md, language.md
src/contexts/automation/adapters/in/
  .gitkeep
src/contexts/automation/adapters/out/
  .gitkeep
src/contexts/automation/application/commands/
  .gitkeep
src/contexts/automation/application/event-handlers/
  .gitkeep
src/contexts/automation/application/ports/in/
  .gitkeep
src/contexts/automation/application/ports/out/
  .gitkeep
src/contexts/automation/application/queries/
  .gitkeep
src/contexts/automation/composition/
  .gitkeep
src/contexts/automation/contracts/
  .gitkeep
src/contexts/automation/domain/
  .gitkeep
src/contexts/automation/tests/application/
  .gitkeep
src/contexts/automation/tests/contract/
  .gitkeep
src/contexts/automation/tests/domain/
  .gitkeep
src/contexts/automation/tests/integration/
  .gitkeep
src/contexts/automation/ui/
  .gitkeep
src/contexts/contract/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/contract/adapters/in/contract/
  read-contracts.functions.ts, read-contracts.input.ts, write-contract.functions.ts, write-contract.input.ts
src/contexts/contract/adapters/in/issue-trace/
  manage-issue-traces.functions.ts, manage-issue-traces.input.ts
src/contexts/contract/adapters/in/recognition/
  recognition.http.server.ts
src/contexts/contract/adapters/out/firestore/
  contract-records.server.ts, contract.server.ts
src/contexts/contract/adapters/out/openai/
  recognition.server.ts
src/contexts/contract/application/commands/contract/
  write-contract.ts
src/contexts/contract/application/commands/issue-trace/
  manage-issue-traces.ts
src/contexts/contract/application/ports/out/contract/
  read-contracts.ts, write-contract.ts
src/contexts/contract/application/ports/out/issue-trace/
  manage-issue-traces.ts
src/contexts/contract/application/queries/contract/
  read-contracts.ts
src/contexts/contract/composition/
  recognition.server.ts, repository-dependencies.server.ts
src/contexts/contract/composition/contract/
  read-contracts.server.ts, write-contract.server.ts
src/contexts/contract/composition/issue-trace/
  manage-issue-traces.server.ts
src/contexts/contract/contracts/
  contract-document.ts, index.ts
src/contexts/contract/domain/baseline/
  baseline.ts
src/contexts/contract/domain/contract/
  contract.ts
src/contexts/contract/domain/contract-item/
  AGENTS.md, contract-item.ts
src/contexts/contract/domain/evidence/
  evidence.ts
src/contexts/contract/tests/application/contract/
  read-contracts.test.ts
src/contexts/contract/tests/integration/contract/
  write-contract.test.ts
src/contexts/contract/tests/integration/issue-trace/
  manage-issue-traces.test.ts
src/contexts/contract/ui/
  index.ts, query-keys.ts
src/contexts/contract/ui/contract/
  contract-injection.tsx, repository-contracts.tsx
src/contexts/contract/ui/issue-trace/
  contract-item-traces.tsx
src/contexts/contract/ui/recognition/
  recognition-tool.tsx
src/contexts/explore/
  AGENTS.md, CONTEXT.md, language.md
src/contexts/explore/adapters/in/search/
  search-resources.functions.ts, search-resources.input.ts
src/contexts/explore/application/ports/out/search/
  search-resources.ts
src/contexts/explore/application/queries/search/
  search-resources.ts
src/contexts/explore/composition/search/
  search-resources.server.ts
src/contexts/explore/contracts/
  index.ts
src/contexts/explore/domain/search/
  matching.ts
src/contexts/explore/tests/application/search/
  search-resources.test.ts
src/contexts/explore/ui/
  index.ts
src/app/features/explore/search/
  AGENTS.md, search-resources.tsx
src/contexts/iam/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/iam/adapters/in/membership/
  change-owner-eligibility.http.server.ts, change-owner-eligibility.input.ts, change-team-membership.http.server.ts, change-team-membership.input.ts, read-members.functions.ts
src/contexts/iam/adapters/out/firestore/
  invitations.server.ts
src/contexts/iam/application/commands/grant/
  access-invitation.ts
src/contexts/iam/application/commands/membership/
  change-owner-eligibility.ts, change-team-membership.ts
src/contexts/iam/application/ports/out/grant/
  invitation-repositories.ts
src/contexts/iam/application/ports/out/membership/
  change-owner-eligibility.ts, change-team-membership.ts
src/contexts/iam/application/queries/membership/
  read-members.ts
src/contexts/iam/composition/
  account-access.server.ts, invitations.server.ts, resource-owner-access.server.ts
src/contexts/iam/composition/membership/
  change-owner-eligibility.server.ts, change-team-membership.server.ts, read-members.server.ts
src/contexts/iam/contracts/
  index.ts
src/contexts/iam/domain/authorization/
  can-enter-account.ts, can-enter-team.ts, can-read-account.ts, can-read-repository.ts, effective-owner.ts
src/contexts/iam/domain/grant/
  access-invitation.ts
src/contexts/iam/domain/membership/
  owner-eligibility.ts
src/contexts/iam/tests/application/membership/
  change-owner-eligibility.test.ts, change-team-membership.test.ts
src/contexts/iam/tests/domain/authorization/
  can-read-account.test.ts
src/contexts/iam/ui/
  index.ts, query-keys.ts
src/contexts/iam/ui/authorization/
  mini-app-access.tsx
src/contexts/iam/ui/grant/
  access-invitations.tsx, invitation-panel.ts
src/contexts/iam/ui/identity/
  mini-app-session.ts, sign-out-button.tsx
src/contexts/iam/ui/membership/
  members.tsx
src/contexts/notification/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/notification/adapters/in/inbox/
  read-inbox.functions.ts, read-inbox.input.ts, set-notice-state.contract.ts, set-notice-state.functions.ts, set-notice-state.input.ts
src/contexts/notification/adapters/out/firestore/
  inbox.server.ts, line-group-bindings.server.ts
src/contexts/notification/application/commands/group-binding/
  manage-line-group.ts
src/contexts/notification/application/commands/inbox/
  set-notice-state.ts
src/contexts/notification/application/event-handlers/delivery/
  line-group-issue-closed.ts
src/contexts/notification/application/ports/out/group-binding/
  line-group-notifications.ts
src/contexts/notification/application/ports/out/inbox/
  read-inbox.ts, set-notice-state.ts
src/contexts/notification/application/queries/inbox/
  read-inbox.ts
src/contexts/notification/composition/
  line-group-bindings.server.ts, remove-assignment-notices.server.ts
src/contexts/notification/composition/inbox/
  read-inbox.server.ts, set-notice-state.server.ts
src/contexts/notification/contracts/
  index.ts
src/contexts/notification/domain/delivery/
  group-delivery.ts
src/contexts/notification/domain/group-binding/
  group-binding.ts
src/contexts/notification/domain/inbox/
  notice-state.ts
src/contexts/notification/tests/application/inbox/
  read-inbox.test.ts, set-notice-state.test.ts
src/contexts/notification/ui/
  index.ts
src/contexts/notification/ui/group-binding/
  line-group-notifications.tsx
src/contexts/notification/ui/inbox/
  notification-inbox.tsx
src/contexts/project/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/project/adapters/in/project/
  create-project.functions.ts, create-project.http.server.ts, create-project.input.ts, list-my-projects.functions.ts, list-my-projects.http.server.ts, list-my-projects.input.ts, manage-project.functions.ts, manage-project.http.server.ts, manage-project.input.ts, read-public-container.functions.ts, read-public-container.http.server.ts, read-public-container.input.ts, set-visibility.functions.ts, set-visibility.input.ts
src/contexts/project/adapters/in/project-item/
  convert-draft-issue.functions.ts, convert-draft-issue.input.ts, create-draft-issue.functions.ts, create-draft-issue.input.ts, manage-issue-items.functions.ts, manage-issue-items.http.server.ts, manage-issue-items.input.ts, set-item-archived.functions.ts, set-item-archived.input.ts
src/contexts/project/adapters/in/project-view/
  manage-views.functions.ts, manage-views.input.ts
src/contexts/project/adapters/in/repository-link/
  manage-repository-links.functions.ts, manage-repository-links.input.ts
src/contexts/project/adapters/out/firestore/
  project.server.ts, repository-links.server.ts
src/contexts/project/application/commands/project/
  set-visibility.ts
src/contexts/project/application/commands/project-item/
  convert-draft-issue.ts, create-draft-issue.ts, manage-issue-items.ts, set-item-archived.ts
src/contexts/project/application/commands/project-view/
  manage-views.ts
src/contexts/project/application/commands/repository-link/
  manage-repository-links.ts
src/contexts/project/application/ports/out/project/
  list-my-projects.ts, set-visibility.ts
src/contexts/project/application/ports/out/project-item/
  convert-draft-issue.ts, create-draft-issue.ts, manage-issue-items.ts, set-item-archived.ts
src/contexts/project/application/ports/out/project-view/
  manage-views.ts
src/contexts/project/application/ports/out/repository-link/
  manage-repository-links.ts
src/contexts/project/application/queries/project/
  list-my-projects.ts, read-public-container.ts
src/contexts/project/composition/
  collaboration.server.ts, repository-links.server.ts
src/contexts/project/composition/project/
  create-project.server.ts, list-my-projects.server.ts, manage-project.server.ts, read-public-container.server.ts, set-visibility.server.ts
src/contexts/project/composition/project-item/
  convert-draft-issue.server.ts, create-draft-issue.server.ts, manage-issue-items.server.ts, set-item-archived.server.ts
src/contexts/project/composition/project-view/
  manage-views.server.ts
src/contexts/project/composition/repository-link/
  manage-repository-links.server.ts
src/contexts/project/domain/project/
  project.ts
src/contexts/project/domain/project-item/
  AGENTS.md, project-item.ts
src/contexts/project/domain/project-view/
  project-view.ts
src/contexts/project/domain/repository-link/
  repository-link.ts
src/contexts/project/tests/application/project/
  read-public-container.test.ts
src/contexts/project/tests/application/project-item/
  manage-issue-items.test.ts
src/contexts/project/tests/integration/project/
  list-my-projects.test.ts, project-lifecycle.test.ts, set-visibility.test.ts
src/contexts/project/tests/integration/project-item/
  convert-draft-issue.test.ts, create-draft-issue.test.ts, set-item-archived.test.ts
src/contexts/project/tests/integration/project-view/
  manage-views.test.ts
src/contexts/project/tests/integration/repository-link/
  manage-repository-links.test.ts
src/contexts/project/ui/
  index.ts, query-keys.ts
src/contexts/project/ui/project/
  create-project-form.tsx, owner-projects.tsx, project-queries.ts, project-settings.tsx, sidebar-projects.tsx
src/contexts/project/ui/project-item/
  add-issue-to-project.tsx, convert-draft-issue.tsx, create-draft-issue.tsx, item-archive-button.tsx, project-items.tsx
src/contexts/project/ui/repository-link/
  repository-project-links.tsx
src/app/features/project/views/
  AGENTS.md, project-views.tsx
src/contexts/repository/
  AGENTS.md, CONTEXT.md, firestore-collections.json, language.md
src/contexts/repository/adapters/in/access/
  manage-access.http.server.ts, manage-access.input.ts
src/contexts/repository/adapters/in/actions/
  action-runs.http.server.ts, read-actions-usage.contract.ts, read-actions-usage.functions.ts, read-actions-usage.test.ts
src/contexts/repository/adapters/in/discussion/
  manage-discussions.functions.ts, manage-discussions.input.ts, read-discussions.functions.ts, read-discussions.input.ts
src/contexts/repository/adapters/in/file/
  download-file.http.server.ts, read-files.functions.ts, read-files.input.ts, write-file.functions.ts, write-file.input.ts
src/contexts/repository/adapters/in/issue/
  list-issues.http.server.ts, list-issues.input.ts, manage-issue-evidence.functions.ts, manage-issue-evidence.input.ts, manage-issue-relations.functions.ts, manage-issue-relations.input.ts, manage-issue.http.server.ts, manage-issue.input.ts, recognize-issue-template.functions.ts
src/contexts/repository/adapters/in/label/
  label-target.ts, manage-labels.functions.ts, manage-labels.input.ts, read-labels.functions.ts, read-labels.input.ts
src/contexts/repository/adapters/in/milestone/
  manage-milestones.functions.ts, manage-milestones.input.ts, read-milestones.functions.ts, read-milestones.input.ts
src/contexts/repository/adapters/in/pulse/
  read-pulse.functions.ts
src/contexts/repository/adapters/in/repository/
  list-repositories.functions.ts, manage-repository.http.server.ts, read-public-container.contract.ts, read-public-container.functions.ts, read-public-container.http.server.ts, read-public-container.test.ts, repositories.http.server.ts, set-visibility.functions.ts, set-visibility.input.ts, transfer-repository.functions.ts, transfer-repository.input.ts
src/contexts/repository/adapters/in/star/
  read-stars.functions.ts, read-stars.input.ts, set-star.functions.ts, set-star.input.ts
src/contexts/repository/adapters/in/wiki/
  read-wiki.functions.ts, read-wiki.input.ts, rename-wiki.functions.ts, rename-wiki.input.ts, revise-wiki.functions.ts, revise-wiki.input.ts
src/contexts/repository/adapters/out/firestore/
  access.server.ts, action-run.server.ts, attendance.server.ts, classifications.server.ts, discussions.server.ts, event-bus.server.ts, files.server.ts, issue.server.ts, pulse.server.ts, relations.server.ts, repository.server.ts, stars.server.ts, wiki.server.ts
src/contexts/repository/adapters/out/repository/
  account-owner.ts
src/contexts/repository/application/commands/access/
  manage-access.ts
src/contexts/repository/application/commands/discussion/
  manage-discussions.ts
src/contexts/repository/application/commands/file/
  write-file.ts
src/contexts/repository/application/commands/issue/
  manage-issue-evidence.ts, manage-issue-relations.ts, manage-issue.ts
src/contexts/repository/application/commands/label/
  manage-labels.ts
src/contexts/repository/application/commands/milestone/
  manage-milestones.ts
src/contexts/repository/application/commands/repository/
  set-visibility.ts, transfer-repository.ts
src/contexts/repository/application/commands/star/
  set-star.ts
src/contexts/repository/application/commands/wiki/
  rename-wiki.ts, revise-wiki.ts
src/contexts/repository/application/ports/out/access/
  manage-access.ts, named-access.ts
src/contexts/repository/application/ports/out/actions/
  read-action-runs.ts
src/contexts/repository/application/ports/out/discussion/
  manage-discussions.ts, read-discussions.ts
src/contexts/repository/application/ports/out/file/
  read-files.ts, write-file.ts
src/contexts/repository/application/ports/out/issue/
  list-issues.ts, manage-issue-evidence.ts, manage-issue-relations.ts, manage-issue.ts
src/contexts/repository/application/ports/out/label/
  manage-labels.ts, read-labels.ts
src/contexts/repository/application/ports/out/milestone/
  manage-milestones.ts, read-milestones.ts
src/contexts/repository/application/ports/out/repository/
  set-visibility.ts, transfer-repository.ts
src/contexts/repository/application/ports/out/star/
  read-stars.ts, set-star.ts
src/contexts/repository/application/ports/out/wiki/
  read-wiki.ts, rename-wiki.ts, revise-wiki.ts
src/contexts/repository/application/queries/actions/
  read-action-runs.ts
src/contexts/repository/application/queries/discussion/
  read-discussions.ts
src/contexts/repository/application/queries/file/
  read-files.ts
src/contexts/repository/application/queries/issue/
  list-issues.ts, select-issue-view.ts
src/contexts/repository/application/queries/label/
  read-labels.ts
src/contexts/repository/application/queries/milestone/
  read-milestones.ts
src/contexts/repository/application/queries/repository/
  read-public-container.ts
src/contexts/repository/application/queries/star/
  read-stars.ts
src/contexts/repository/application/queries/wiki/
  read-wiki.ts
src/contexts/repository/composition/
  access.server.ts, attendance.server.ts, collaboration.server.ts, invitation-access.server.ts, manage-issue.server.ts
src/contexts/repository/composition/access/
  manage-access.server.ts
src/contexts/repository/composition/actions/
  action-runs.server.ts, read-actions-usage.server.ts
src/contexts/repository/composition/discussion/
  manage-discussions.server.ts, read-discussions.server.ts
src/contexts/repository/composition/file/
  download-file.server.ts, read-files.server.ts, write-file.server.ts
src/contexts/repository/composition/issue/
  list-issues.server.ts, manage-issue-evidence.server.ts, manage-issue-relations.server.ts
src/contexts/repository/composition/label/
  manage-labels.server.ts, read-labels.server.ts
src/contexts/repository/composition/milestone/
  manage-milestones.server.ts, read-milestones.server.ts
src/contexts/repository/composition/pulse/
  read-pulse.server.ts
src/contexts/repository/composition/repository/
  manage-repository.server.ts, read-public-container.server.ts, repositories.server.ts, set-visibility.server.ts, transfer-repository.server.ts
src/contexts/repository/composition/star/
  read-stars.server.ts, set-star.server.ts
src/contexts/repository/composition/wiki/
  read-wiki.server.ts, rename-wiki.server.ts, revise-wiki.server.ts
src/contexts/repository/contracts/
  attendance.ts, index.ts
src/contexts/repository/domain/actions/
  AGENTS.md, workflows.ts
src/contexts/repository/domain/activity/
  check-out.ts
src/contexts/repository/domain/discussion/
  discussion.ts
src/contexts/repository/domain/file/
  AGENTS.md, file.ts
src/contexts/repository/domain/issue/
  AGENTS.md, issue.ts, mentions.ts, relations.ts
src/contexts/repository/domain/label/
  label.ts
src/contexts/repository/domain/milestone/
  milestone.ts
src/contexts/repository/domain/pulse/
  AGENTS.md, pulse.ts
src/contexts/repository/domain/repository/
  repository.ts
src/contexts/repository/domain/wiki/
  wiki.ts
src/contexts/repository/tests/application/access/
  manage-access.test.ts
src/contexts/repository/tests/application/discussion/
  read-discussions.test.ts
src/contexts/repository/tests/application/issue/
  list-issues.test.ts, manage-issue.test.ts, select-issue-view.test.ts
src/contexts/repository/tests/application/label/
  read-labels.test.ts
src/contexts/repository/tests/application/milestone/
  read-milestones.test.ts
src/contexts/repository/tests/application/repository/
  read-public-container.test.ts
src/contexts/repository/tests/application/star/
  read-stars.test.ts
src/contexts/repository/tests/application/wiki/
  read-wiki.test.ts
src/contexts/repository/tests/domain/
  resources.test.ts
src/contexts/repository/tests/domain/repository/
  repository.test.ts
src/contexts/repository/tests/fixtures/
  repository-resources.ts
src/contexts/repository/tests/integration/discussion/
  manage-discussions.test.ts
src/contexts/repository/tests/integration/file/
  read-files.test.ts, write-file.test.ts
src/contexts/repository/tests/integration/issue/
  manage-issue-evidence.test.ts, manage-issue-relations.test.ts
src/contexts/repository/tests/integration/label/
  manage-labels.test.ts
src/contexts/repository/tests/integration/milestone/
  manage-milestones.test.ts
src/contexts/repository/tests/integration/pulse/
  read-pulse.test.ts
src/contexts/repository/tests/integration/repository/
  set-visibility.test.ts, transfer-repository.test.ts
src/contexts/repository/tests/integration/star/
  set-star.test.ts
src/contexts/repository/tests/integration/wiki/
  rename-wiki.test.ts, revise-wiki.test.ts
src/contexts/repository/ui/
  index.ts, query-keys.ts
src/contexts/repository/ui/access/
  named-access.tsx, repository-access.tsx
src/contexts/repository/ui/actions/
  actions-usage.tsx, repository-actions.tsx
src/contexts/repository/ui/attendance/
  repository-attendance.tsx
src/contexts/repository/ui/discussion/
  repository-discussions.tsx
src/contexts/repository/ui/file/
  repository-files.tsx
src/contexts/repository/ui/issue/
  issue-evidence.tsx, issue-queries.ts, issue-relations.tsx, issue-templates.tsx, repository-issues.css, repository-issues.tsx
src/contexts/repository/ui/label/
  repository-labels.tsx
src/contexts/repository/ui/milestone/
  repository-milestones.tsx
src/contexts/repository/ui/pulse/
  pulse-chart.tsx, repository-pulse.tsx
src/contexts/repository/ui/repository/
  profile-repositories.tsx, repository-directory.tsx, repository-queries.ts, repository-settings.tsx, settings-panel.ts, sidebar-repositories.tsx
src/app/features/repository/star/
  AGENTS.md, repository-stars.tsx
src/contexts/repository/ui/wiki/
  repository-wiki.tsx
src/infrastructure/
  AGENTS.md, README.md
src/core/operation/
  README.md, operation.ts
src/infrastructure/http/errors/
  failure-text.ts
src/infrastructure/http/middleware/
  server-function-middleware.ts
src/infrastructure/http/request/
  operation.ts, upstream.server.ts
src/infrastructure/http/response/
  json-endpoint.server.ts, private-json.server.ts
src/infrastructure/messaging/command-bus/
  .gitkeep, lease-heartbeat.server.ts
src/infrastructure/messaging/event-bus/
  .gitkeep
src/infrastructure/messaging/message-bus/
  .gitkeep
src/infrastructure/persistence/
  transaction-scope.ts
src/infrastructure/integrations/
  AGENTS.md, README.md
src/infrastructure/integrations/cwa/
  climate.http.server.ts, forecast.server.ts, ui.tsx
src/infrastructure/integrations/firebase/
  AGENTS.md, README.md
src/infrastructure/integrations/firebase/admin/
  app.server.ts
src/infrastructure/integrations/firebase/admin/auth/
  identity.server.ts
src/infrastructure/integrations/firebase/admin/firestore/
  firestore.server.ts, transaction-scope.server.ts
src/infrastructure/integrations/firebase/client/
  app.browser.ts, emulator.browser.ts
src/infrastructure/integrations/firebase/client/auth/
  auth.browser.ts
src/infrastructure/integrations/firebase/client/firestore/
  collection.browser.ts, firestore.browser.ts
src/infrastructure/integrations/firebase/deployment/firestore/
  firestore.indexes.json, firestore.rules
src/infrastructure/integrations/firebase/deployment/storage/
  storage.rules
src/infrastructure/integrations/firebase/emulators/
  address.ts, run.sh
src/infrastructure/integrations/firebase/server/
  workload-identity.server.ts
src/infrastructure/integrations/firebase/server/storage/
  objects.server.ts
src/infrastructure/integrations/geolocation/
  ui.tsx
src/infrastructure/integrations/google-maps/
  coordinates.ts, distance-map.server.ts, distance.http.server.ts, ui.tsx
src/infrastructure/integrations/line/
  AGENTS.md, README.md, index.ts
src/infrastructure/integrations/line/authentication/
  channel-token.server.ts, verify-id-token.server.ts
src/infrastructure/integrations/line/config/
  api-origin.server.ts, required-env.server.ts
src/infrastructure/integrations/line/messaging/
  client.server.ts, config.server.ts
src/infrastructure/integrations/line/messaging/actions/
  rich-menu-switch.ts
src/infrastructure/integrations/line/messaging/chat/
  command.server.ts
src/infrastructure/integrations/line/messaging/delivery/
  outbox.server.ts, reply.server.ts
src/infrastructure/integrations/line/messaging/events/
  events.ts
src/infrastructure/integrations/line/messaging/group/
  group-events.ts
src/infrastructure/integrations/line/messaging/inbox/
  inbox.server.ts
src/infrastructure/integrations/line/messaging/messages/
  confirmation.ts
src/infrastructure/integrations/line/messaging/messages/flex/
  bubble.ts
src/infrastructure/integrations/line/messaging/rich-menu/
  AGENTS.md, artwork.ts, grid.ts, manage-menu.server.ts, native-menu.ts, publish-grid.server.ts, publish-native.server.ts, render.server.ts, rich-menu.json
src/infrastructure/integrations/line/messaging/rich-menu/ui/
  export-image.ts, index.ts, rich-menu-editor.tsx, rich-menu-preview.tsx, rich-menu-tile-fields.tsx
src/infrastructure/integrations/line/messaging/webhook/
  payload.ts, receive.server.ts, signed-body.server.ts
src/infrastructure/integrations/line/liff/
  admin.server.ts, initialize.ts, messaging.ts, session.ts, sharing.ts
src/infrastructure/integrations/line/login/
  config.server.ts, profile.server.ts
src/infrastructure/integrations/line/mini-app/
  config.server.ts, url.ts
src/infrastructure/integrations/line/mini-app/service-message/
  client.server.ts, notification-sessions.server.ts
src/infrastructure/integrations/openai/recognition/
  issue-template-recognition.server.ts, recognition.server.ts
src/shadcn/
  AGENTS.md, README.md, styles.css
src/shadcn/components/ui/
  accordion.tsx, alert-dialog.tsx, alert.tsx, aspect-ratio.tsx, attachment.tsx, avatar.tsx, badge.tsx, breadcrumb.tsx, bubble.tsx, button-group.tsx, button.tsx, calendar.tsx, card.tsx, carousel.tsx, chart.tsx, checkbox.tsx, code-block.tsx, collapsible.tsx, combobox.tsx, command.tsx, context-menu.tsx, dialog.tsx, direction.tsx, drawer.tsx, dropdown-menu.tsx, empty.tsx, field.tsx, hover-card.tsx, input-group.tsx, input-otp.tsx, input.tsx, item.tsx, kbd.tsx, label.tsx, marker.tsx, menubar.tsx, message-scroller.tsx, message.tsx, native-select.tsx, navigation-menu.tsx, pagination.tsx, popover.tsx, progress.tsx, questionnaire.tsx, radio-group.tsx, resizable.tsx, scroll-area.tsx, select.tsx, separator.tsx, sheet.tsx, sidebar.tsx, skeleton.tsx, slider.tsx, spinner.tsx, switch.tsx, table.tsx, tabs.tsx, textarea.tsx, toast.tsx, toggle-group.tsx, toggle.tsx, tooltip.tsx, trace.tsx
src/shadcn/hooks/
  use-highlighted-code.ts, use-mobile.ts
src/shadcn/lib/
  highlighter.tsx, utils.ts
tests/
  AGENTS.md, rich-menu-publish.test.ts, workspace-query-scopes.test.ts
tests/architecture/
  architecture.ts, boundaries.test.mjs, context-boundaries.ts, lifecycle.test.mjs, module-graph.ts, resource-model-spec.test.mjs, scaffold-operation.test.mjs, source-ast.test.mjs
tests/browser/
  AGENTS.md, attendance.spec.ts, external-tools.spec.ts, geolocation.spec.ts, line-group-notifications.spec.ts, named-access.spec.ts, profile.spec.ts, projects.spec.ts, repositories.spec.ts, repository-access.spec.ts, repository-issues.spec.ts, resource-lifecycle.spec.ts, rich-menu.spec.ts, session.spec.ts, team-switcher.spec.ts, workspace-navigation.spec.ts
tests/contract/
  line-adapters.test.mjs, line-api-contract.test.ts, line-auth.test.ts, platform-auth.test.ts
tests/firebase/
  line-identity.spec.ts, playwright.config.ts, projects.spec.ts
tests/integration/
  AGENTS.md, access-invitations.test.ts, account-selection.test.ts, actions-usage.test.ts, attendance.test.ts, business-workspace.test.ts, client-bundle.ts, contract-injection.test.ts, discussion-issue-contract.test.ts, external-tools.test.ts, issue-achievement.test.ts, line-group-notifications.test.ts, notification-inbox.test.ts, ownership.test.ts, repository-lifecycle.test.ts, repository-named-access.test.ts, resource-lifecycle.test.ts, retry-repository-events.test.ts, team-membership.test.ts, ui-boundaries.test.ts, verification.test.mjs, webhook.test.ts, worker.test.ts
tests/rich-menu-render/
  playwright.config.ts, render.spec.ts
tests/support/
  browser-firebase.ts, firebase-auth.ts, firestore.ts, node-suite.ts
tools/
  AGENTS.md
tools/line/
  dev.ts
```

## 檔案搬移對照

| 修改前                                                                            | 修改後                                                                                      |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `src/app/composition/access-invitations.functions.ts`                             | `src/routes/functions/access/access-invitations.functions.ts`                               |
| `src/app/composition/access-invitations.server.ts`                                | `src/bootstrap/operations/access/access-invitations.server.ts`                              |
| `src/app/composition/line-account-registration.server.ts`                         | `src/bootstrap/operations/line-identity/line-account-registration.server.ts`                |
| `src/app/composition/line-delivery.server.ts`                                     | `src/bootstrap/operations/line-messaging/line-delivery.server.ts`                           |
| `src/app/composition/line-firebase-token.server.ts`                               | `src/bootstrap/operations/line-identity/line-firebase-token.server.ts`                      |
| `src/app/composition/line-group-notifications.server.ts`                          | `src/bootstrap/operations/line-messaging/line-group-notifications.server.ts`                |
| `src/app/composition/line-webhook.server.ts`                                      | `src/bootstrap/operations/line-messaging/line-webhook.server.ts`                            |
| `src/app/composition/line-worker-entry.server.ts`                                 | `src/bootstrap/operations/line-messaging/line-worker-entry.server.ts`                       |
| `src/app/composition/line-worker.server.ts`                                       | `src/bootstrap/operations/line-messaging/line-worker.server.ts`                             |
| `src/app/composition/manage-issue.server.ts`                                      | `src/bootstrap/operations/issue/manage-issue.server.ts`                                     |
| `src/app/composition/repository-attendance.functions.ts`                          | `src/app/composition/attendance/repository-attendance.functions.ts`                         |
| `src/app/composition/repository-attendance.server.ts`                             | `src/app/composition/attendance/repository-attendance.server.ts`                            |
| `src/app/composition/repository-event-bus.server.ts`                              | `src/bootstrap/events/repository-event-bus.server.ts`                                       |
| `src/app/composition/retry-repository-events.server.ts`                           | `src/bootstrap/operations/repository-events/retry-repository-events.server.ts`              |
| `src/app/composition/rich-menu-render.server.ts`                                  | `src/bootstrap/operations/rich-menu/rich-menu-render.server.ts`                             |
| `src/app/composition/tool-http.server.ts`                                         | `src/bootstrap/operations/tools/tool-http.server.ts`                                        |
| `src/contexts/account/adapters/in/firebase-session.http.server.ts`                | `src/routes/api/handlers/account/identity/firebase-session.http.server.ts`                  |
| `src/contexts/account/adapters/in/list-my-accounts.http.server.ts`                | `src/routes/api/handlers/account/directory/list-my-accounts.http.server.ts`                 |
| `src/contexts/account/adapters/in/list-my-accounts.input.ts`                      | `src/contexts/account/contracts/operations/directory/list-my-accounts.input.ts`             |
| `src/contexts/account/adapters/in/manage-owners.http.server.ts`                   | `src/routes/api/handlers/account/ownership/manage-owners.http.server.ts`                    |
| `src/contexts/account/adapters/in/manage-owners.input.ts`                         | `src/contexts/account/contracts/operations/ownership/manage-owners.input.ts`                |
| `src/contexts/account/adapters/in/manage-teams.http.server.ts`                    | `src/routes/api/handlers/account/team/manage-teams.http.server.ts`                          |
| `src/contexts/account/adapters/in/manage-teams.input.ts`                          | `src/contexts/account/contracts/operations/team/manage-teams.input.ts`                      |
| `src/contexts/account/adapters/in/read-account.http.server.ts`                    | `src/routes/api/handlers/account/directory/read-account.http.server.ts`                     |
| `src/contexts/account/adapters/in/read-account.input.ts`                          | `src/contexts/account/contracts/operations/directory/read-account.input.ts`                 |
| `src/contexts/account/adapters/in/read-governance.functions.ts`                   | `src/routes/functions/account/governance/read-governance.functions.ts`                      |
| `src/contexts/account/adapters/in/read-public-profile.functions.ts`               | `src/routes/functions/account/profile/read-public-profile.functions.ts`                     |
| `src/contexts/account/adapters/in/read-public-profile.input.ts`                   | `src/contexts/account/contracts/operations/profile/read-public-profile.input.ts`            |
| `src/contexts/account/adapters/in/set-follow.functions.ts`                        | `src/routes/functions/account/follow/set-follow.functions.ts`                               |
| `src/contexts/account/adapters/in/set-follow.input.ts`                            | `src/contexts/account/adapters/in/follow/set-follow.input.ts`                               |
| `src/contexts/account/adapters/in/user-profile.http.server.ts`                    | `src/routes/api/handlers/account/profile/user-profile.http.server.ts`                       |
| `src/contexts/account/adapters/out/firestore-achievement.server.ts`               | `src/infrastructure/persistence/account/firestore/achievement.server.ts`                    |
| `src/contexts/account/adapters/out/firestore-follow.server.ts`                    | `src/infrastructure/persistence/account/firestore/follow.server.ts`                         |
| `src/contexts/account/adapters/out/firestore-governance.server.ts`                | `src/bootstrap/dependencies/account/firestore/governance.server.ts`                         |
| `src/contexts/account/adapters/out/firestore-identity-deletions.server.ts`        | `src/infrastructure/persistence/account/firestore/identity-deletions.server.ts`             |
| `src/contexts/account/adapters/out/firestore-line-identity.server.ts`             | `src/infrastructure/persistence/account/firestore/line-identity.server.ts`                  |
| `src/contexts/account/adapters/out/firestore-ownership.server.ts`                 | `src/infrastructure/persistence/account/firestore/ownership.server.ts`                      |
| `src/contexts/account/adapters/out/firestore-profile.server.ts`                   | `src/bootstrap/dependencies/account/firestore/profile.server.ts`                            |
| `src/contexts/account/adapters/out/list-my-accounts.server.ts`                    | `src/bootstrap/dependencies/account/firestore/list-my-accounts.server.ts`                   |
| `src/contexts/account/adapters/out/mark-account-access-change.server.ts`          | `src/infrastructure/persistence/account/firestore/mark-account-access-change.server.ts`     |
| `src/contexts/account/adapters/out/personal-account.server.ts`                    | `src/infrastructure/persistence/account/firestore/personal-account.server.ts`               |
| `src/contexts/account/adapters/out/read-account.server.ts`                        | `src/bootstrap/dependencies/account/directory/read-account.server.ts`                       |
| `src/contexts/account/application/commands/delete-firebase-identity.ts`           | `src/contexts/account/application/commands/identity/delete-firebase-identity.ts`            |
| `src/contexts/account/application/commands/evaluate-issue-achievement.ts`         | `src/contexts/account/application/commands/achievement/evaluate-issue-achievement.ts`       |
| `src/contexts/account/application/commands/manage-owners.ts`                      | `src/contexts/account/application/commands/ownership/manage-owners.ts`                      |
| `src/contexts/account/application/commands/manage-teams.ts`                       | `src/contexts/account/application/commands/team/manage-teams.ts`                            |
| `src/contexts/account/application/commands/set-follow.ts`                         | `src/contexts/account/application/commands/follow/set-follow.ts`                            |
| `src/contexts/account/application/ports/out/list-my-accounts.ts`                  | `src/contexts/account/application/ports/out/directory/list-my-accounts.ts`                  |
| `src/contexts/account/application/ports/out/manage-owners.ts`                     | `src/contexts/account/application/ports/out/ownership/manage-owners.ts`                     |
| `src/contexts/account/application/ports/out/manage-teams.ts`                      | `src/contexts/account/application/ports/out/team/manage-teams.ts`                           |
| `src/contexts/account/application/ports/out/read-account.ts`                      | `src/contexts/account/application/ports/out/directory/read-account.ts`                      |
| `src/contexts/account/application/ports/out/read-public-profile.ts`               | `src/contexts/account/application/ports/out/profile/read-public-profile.ts`                 |
| `src/contexts/account/application/ports/out/set-follow.ts`                        | `src/contexts/account/application/ports/out/follow/set-follow.ts`                           |
| `src/contexts/account/application/queries/list-my-accounts.ts`                    | `src/contexts/account/application/queries/directory/list-my-accounts.ts`                    |
| `src/contexts/account/application/queries/read-account.ts`                        | `src/contexts/account/application/queries/directory/read-account.ts`                        |
| `src/contexts/account/application/queries/read-public-profile.ts`                 | `src/contexts/account/application/queries/profile/read-public-profile.ts`                   |
| `src/contexts/account/application/queries/visible-teams.ts`                       | `src/contexts/account/application/queries/team/visible-teams.ts`                            |
| `src/contexts/account/application/services/ownership.ts`                          | `src/contexts/account/application/services/ownership/ownership.ts`                          |
| `src/contexts/account/composition/firebase-session.server.ts`                     | `src/bootstrap/operations/account/identity/firebase-session.server.ts`                      |
| `src/contexts/account/composition/list-my-accounts.server.ts`                     | `src/bootstrap/operations/account/directory/list-my-accounts.server.ts`                     |
| `src/contexts/account/composition/manage-owners.server.ts`                        | `src/bootstrap/operations/account/ownership/manage-owners.server.ts`                        |
| `src/contexts/account/composition/manage-teams.server.ts`                         | `src/bootstrap/operations/account/team/manage-teams.server.ts`                              |
| `src/contexts/account/composition/ownership-store.server.ts`                      | `src/bootstrap/operations/account/ownership/ownership-store.server.ts`                      |
| `src/contexts/account/composition/read-account.server.ts`                         | `src/bootstrap/operations/account/directory/read-account.server.ts`                         |
| `src/contexts/account/composition/read-governance.server.ts`                      | `src/bootstrap/operations/account/governance/read-governance.server.ts`                     |
| `src/contexts/account/composition/read-public-profile.server.ts`                  | `src/bootstrap/operations/account/profile/read-public-profile.server.ts`                    |
| `src/contexts/account/composition/set-follow.server.ts`                           | `src/bootstrap/operations/account/follow/set-follow.server.ts`                              |
| `src/contexts/account/composition/user-profile.server.ts`                         | `src/bootstrap/operations/account/profile/user-profile.server.ts`                           |
| `src/contexts/account/tests/application/list-my-accounts.test.ts`                 | `src/contexts/account/tests/application/directory/list-my-accounts.test.ts`                 |
| `src/contexts/account/tests/application/manage-owners.test.ts`                    | `src/contexts/account/tests/application/ownership/manage-owners.test.ts`                    |
| `src/contexts/account/tests/application/manage-teams.test.ts`                     | `src/contexts/account/tests/application/team/manage-teams.test.ts`                          |
| `src/contexts/account/tests/application/read-account.test.ts`                     | `src/contexts/account/tests/application/directory/read-account.test.ts`                     |
| `src/contexts/account/tests/application/read-public-profile.test.ts`              | `src/contexts/account/tests/application/profile/read-public-profile.test.ts`                |
| `src/contexts/account/tests/application/set-follow.test.ts`                       | `src/contexts/account/tests/integration/follow/set-follow.test.ts`                          |
| `src/contexts/account/ui/account-directory.ts`                                    | `src/app/features/account/directory/account-directory.ts`                                   |
| `src/contexts/account/ui/account-governance.tsx`                                  | `src/app/features/account/governance/account-governance.tsx`                                |
| `src/contexts/account/ui/account-management.tsx`                                  | `src/app/features/account/ownership/account-management.tsx`                                 |
| `src/contexts/account/ui/account-switcher.tsx`                                    | `src/app/features/account/directory/account-switcher.tsx`                                   |
| `src/contexts/account/ui/achievements.tsx`                                        | `src/app/features/account/achievement/achievements.tsx`                                     |
| `src/contexts/account/ui/create-owner-account.tsx`                                | `src/app/features/account/ownership/create-owner-account.tsx`                               |
| `src/contexts/account/ui/governance-panels.ts`                                    | `src/app/features/account/governance/governance-panels.ts`                                  |
| `src/contexts/account/ui/personal-profile.tsx`                                    | `src/app/features/account/profile/personal-profile.tsx`                                     |
| `src/contexts/account/ui/public-profile.tsx`                                      | `src/app/features/account/profile/public-profile.tsx`                                       |
| `src/contexts/account/ui/sidebar-account.tsx`                                     | `src/app/features/account/directory/sidebar-account.tsx`                                    |
| `src/contexts/account/ui/team-option-labels.ts`                                   | `src/app/features/account/team/team-option-labels.ts`                                       |
| `src/contexts/account/ui/team-settings.tsx`                                       | `src/app/features/account/team/team-settings.tsx`                                           |
| `src/contexts/contract/adapters/in/manage-issue-traces.functions.ts`              | `src/routes/functions/contract/issue-trace/manage-issue-traces.functions.ts`                |
| `src/contexts/contract/adapters/in/manage-issue-traces.input.ts`                  | `src/contexts/contract/contracts/operations/issue-trace/manage-issue-traces.input.ts`       |
| `src/contexts/contract/adapters/in/read-contracts.functions.ts`                   | `src/routes/functions/contract/contract/read-contracts.functions.ts`                        |
| `src/contexts/contract/adapters/in/read-contracts.input.ts`                       | `src/contexts/contract/contracts/operations/contract/read-contracts.input.ts`               |
| `src/contexts/contract/adapters/in/recognition.http.server.ts`                    | `src/routes/api/handlers/contract/recognition/recognition.http.server.ts`                   |
| `src/contexts/contract/adapters/in/write-contract.functions.ts`                   | `src/routes/functions/contract/contract/write-contract.functions.ts`                        |
| `src/contexts/contract/adapters/in/write-contract.input.ts`                       | `src/contexts/contract/contracts/operations/contract/write-contract.input.ts`               |
| `src/contexts/contract/adapters/out/firestore-contract-records.server.ts`         | `src/infrastructure/persistence/contract/firestore/contract-records.server.ts`              |
| `src/contexts/contract/adapters/out/firestore-contract.server.ts`                 | `src/bootstrap/dependencies/contract/firestore/contract.server.ts`                          |
| `src/contexts/contract/adapters/out/recognition.server.ts`                        | `src/infrastructure/integrations/openai/contract/recognition.server.ts`                     |
| `src/contexts/contract/application/commands/manage-issue-traces.ts`               | `src/contexts/contract/application/commands/issue-trace/manage-issue-traces.ts`             |
| `src/contexts/contract/application/commands/write-contract.ts`                    | `src/contexts/contract/application/commands/contract/write-contract.ts`                     |
| `src/contexts/contract/application/ports/out/manage-issue-traces.ts`              | `src/contexts/contract/application/ports/out/issue-trace/manage-issue-traces.ts`            |
| `src/contexts/contract/application/ports/out/read-contracts.ts`                   | `src/contexts/contract/application/ports/out/contract/read-contracts.ts`                    |
| `src/contexts/contract/application/ports/out/write-contract.ts`                   | `src/contexts/contract/application/ports/out/contract/write-contract.ts`                    |
| `src/contexts/contract/application/queries/read-contracts.ts`                     | `src/contexts/contract/application/queries/contract/read-contracts.ts`                      |
| `src/contexts/contract/composition/manage-issue-traces.server.ts`                 | `src/bootstrap/operations/contract/issue-trace/manage-issue-traces.server.ts`               |
| `src/contexts/contract/composition/read-contracts.server.ts`                      | `src/bootstrap/operations/contract/contract/read-contracts.server.ts`                       |
| `src/contexts/contract/composition/write-contract.server.ts`                      | `src/bootstrap/operations/contract/contract/write-contract.server.ts`                       |
| `src/contexts/contract/tests/application/manage-issue-traces.test.ts`             | `src/contexts/contract/tests/integration/issue-trace/manage-issue-traces.test.ts`           |
| `src/contexts/contract/tests/application/read-contracts.test.ts`                  | `src/contexts/contract/tests/application/contract/read-contracts.test.ts`                   |
| `src/contexts/contract/tests/application/write-contract.test.ts`                  | `src/contexts/contract/tests/integration/contract/write-contract.test.ts`                   |
| `src/contexts/contract/ui/contract-injection.tsx`                                 | `src/app/features/contract/contract/contract-injection.tsx`                                 |
| `src/contexts/contract/ui/contract-item-traces.tsx`                               | `src/app/features/contract/issue-trace/contract-item-traces.tsx`                            |
| `src/contexts/contract/ui/recognition-tool.tsx`                                   | `src/app/features/contract/recognition/recognition-tool.tsx`                                |
| `src/contexts/contract/ui/repository-contracts.tsx`                               | `src/app/features/contract/contract/repository-contracts.tsx`                               |
| `src/contexts/explore/adapters/in/search-resources.functions.ts`                  | `src/routes/functions/explore/search/search-resources.functions.ts`                         |
| `src/contexts/explore/adapters/in/search-resources.input.ts`                      | `src/contexts/explore/contracts/operations/search/search-resources.input.ts`                |
| `src/contexts/explore/application/ports/out/search-resources.ts`                  | `src/contexts/explore/application/ports/out/search/search-resources.ts`                     |
| `src/contexts/explore/application/queries/search-resources.ts`                    | `src/contexts/explore/application/queries/search/search-resources.ts`                       |
| `src/contexts/explore/composition/search-resources.server.ts`                     | `src/bootstrap/operations/explore/search/search-resources.server.ts`                        |
| `src/contexts/explore/tests/application/search-resources.test.ts`                 | `src/contexts/explore/tests/application/search/search-resources.test.ts`                    |
| `src/contexts/explore/ui/search-resources.tsx`                                    | `src/app/features/explore/search/search-resources.tsx`                                      |
| `src/contexts/iam/adapters/in/change-owner-eligibility.http.server.ts`            | `src/routes/api/handlers/iam/membership/change-owner-eligibility.http.server.ts`            |
| `src/contexts/iam/adapters/in/change-owner-eligibility.input.ts`                  | `src/contexts/iam/contracts/operations/membership/change-owner-eligibility.input.ts`        |
| `src/contexts/iam/adapters/in/change-team-membership.http.server.ts`              | `src/routes/api/handlers/iam/membership/change-team-membership.http.server.ts`              |
| `src/contexts/iam/adapters/in/change-team-membership.input.ts`                    | `src/contexts/iam/contracts/operations/membership/change-team-membership.input.ts`          |
| `src/contexts/iam/adapters/in/read-members.functions.ts`                          | `src/routes/functions/iam/membership/read-members.functions.ts`                             |
| `src/contexts/iam/adapters/out/firestore-invitations.server.ts`                   | `src/bootstrap/dependencies/iam/firestore/invitations.server.ts`                            |
| `src/contexts/iam/application/commands/access-invitation.ts`                      | `src/contexts/iam/application/commands/grant/access-invitation.ts`                          |
| `src/contexts/iam/application/commands/change-owner-eligibility.ts`               | `src/contexts/iam/application/commands/membership/change-owner-eligibility.ts`              |
| `src/contexts/iam/application/commands/change-team-membership.ts`                 | `src/contexts/iam/application/commands/membership/change-team-membership.ts`                |
| `src/contexts/iam/application/ports/out/change-owner-eligibility.ts`              | `src/contexts/iam/application/ports/out/membership/change-owner-eligibility.ts`             |
| `src/contexts/iam/application/ports/out/change-team-membership.ts`                | `src/contexts/iam/application/ports/out/membership/change-team-membership.ts`               |
| `src/contexts/iam/application/ports/out/invitation-repositories.ts`               | `src/contexts/iam/application/ports/out/grant/invitation-repositories.ts`                   |
| `src/contexts/iam/application/queries/read-members.ts`                            | `src/contexts/iam/application/queries/membership/read-members.ts`                           |
| `src/contexts/iam/composition/change-owner-eligibility.server.ts`                 | `src/bootstrap/operations/iam/membership/change-owner-eligibility.server.ts`                |
| `src/contexts/iam/composition/change-team-membership.server.ts`                   | `src/bootstrap/operations/iam/membership/change-team-membership.server.ts`                  |
| `src/contexts/iam/composition/read-members.server.ts`                             | `src/bootstrap/operations/iam/membership/read-members.server.ts`                            |
| `src/contexts/iam/tests/application/change-owner-eligibility.test.ts`             | `src/contexts/iam/tests/application/membership/change-owner-eligibility.test.ts`            |
| `src/contexts/iam/tests/application/change-team-membership.test.ts`               | `src/contexts/iam/tests/application/membership/change-team-membership.test.ts`              |
| `src/contexts/iam/tests/can-read-account.test.ts`                                 | `src/contexts/iam/tests/domain/authorization/can-read-account.test.ts`                      |
| `src/contexts/iam/ui/access-invitations.tsx`                                      | `src/app/features/iam/grant/access-invitations.tsx`                                         |
| `src/contexts/iam/ui/invitation-panel.ts`                                         | `src/app/features/iam/grant/invitation-panel.ts`                                            |
| `src/contexts/iam/ui/members.tsx`                                                 | `src/app/features/iam/membership/members.tsx`                                               |
| `src/contexts/iam/ui/mini-app-access.tsx`                                         | `src/app/features/iam/authorization/mini-app-access.tsx`                                    |
| `src/contexts/iam/ui/mini-app-session.ts`                                         | `src/app/features/iam/identity/mini-app-session.ts`                                         |
| `src/contexts/iam/ui/sign-out-button.tsx`                                         | `src/app/features/iam/identity/sign-out-button.tsx`                                         |
| `src/contexts/notification/adapters/in/read-inbox.functions.ts`                   | `src/routes/functions/notification/inbox/read-inbox.functions.ts`                           |
| `src/contexts/notification/adapters/in/read-inbox.input.ts`                       | `src/contexts/notification/contracts/operations/inbox/read-inbox.input.ts`                  |
| `src/contexts/notification/adapters/in/set-notice-state.contract.ts`              | `src/contexts/notification/contracts/operations/inbox/set-notice-state.contract.ts`         |
| `src/contexts/notification/adapters/in/set-notice-state.functions.ts`             | `src/routes/functions/notification/inbox/set-notice-state.functions.ts`                     |
| `src/contexts/notification/adapters/in/set-notice-state.input.ts`                 | `src/contexts/notification/contracts/operations/inbox/set-notice-state.input.ts`            |
| `src/contexts/notification/adapters/out/firestore-inbox.server.ts`                | `src/bootstrap/dependencies/notification/firestore/inbox.server.ts`                         |
| `src/contexts/notification/adapters/out/firestore-line-group-bindings.server.ts`  | `src/infrastructure/persistence/notification/firestore/line-group-bindings.server.ts`       |
| `src/contexts/notification/application/commands/manage-line-group.ts`             | `src/contexts/notification/application/commands/group-binding/manage-line-group.ts`         |
| `src/contexts/notification/application/commands/set-notice-state.ts`              | `src/contexts/notification/application/commands/inbox/set-notice-state.ts`                  |
| `src/contexts/notification/application/event-handlers/line-group-issue-closed.ts` | `src/contexts/notification/application/event-handlers/delivery/line-group-issue-closed.ts`  |
| `src/contexts/notification/application/ports/out/line-group-notifications.ts`     | `src/contexts/notification/application/ports/out/group-binding/line-group-notifications.ts` |
| `src/contexts/notification/application/ports/out/read-inbox.ts`                   | `src/contexts/notification/application/ports/out/inbox/read-inbox.ts`                       |
| `src/contexts/notification/application/ports/out/set-notice-state.ts`             | `src/contexts/notification/application/ports/out/inbox/set-notice-state.ts`                 |
| `src/contexts/notification/application/queries/read-inbox.ts`                     | `src/contexts/notification/application/queries/inbox/read-inbox.ts`                         |
| `src/contexts/notification/composition/read-inbox.server.ts`                      | `src/bootstrap/operations/notification/inbox/read-inbox.server.ts`                          |
| `src/contexts/notification/composition/set-notice-state.server.ts`                | `src/bootstrap/operations/notification/inbox/set-notice-state.server.ts`                    |
| `src/contexts/notification/tests/application/read-inbox.test.ts`                  | `src/contexts/notification/tests/application/inbox/read-inbox.test.ts`                      |
| `src/contexts/notification/tests/application/set-notice-state.test.ts`            | `src/contexts/notification/tests/application/inbox/set-notice-state.test.ts`                |
| `src/contexts/notification/ui/line-group-notifications.tsx`                       | `src/app/features/notification/group-binding/line-group-notifications.tsx`                  |
| `src/contexts/notification/ui/notification-inbox.tsx`                             | `src/app/features/notification/inbox/notification-inbox.tsx`                                |
| `src/contexts/project/adapters/in/convert-draft-issue.functions.ts`               | `src/routes/functions/project/project-item/convert-draft-issue.functions.ts`                |
| `src/contexts/project/adapters/in/convert-draft-issue.input.ts`                   | `src/contexts/project/adapters/in/project-item/convert-draft-issue.input.ts`                |
| `src/contexts/project/adapters/in/create-draft-issue.functions.ts`                | `src/routes/functions/project/project-item/create-draft-issue.functions.ts`                 |
| `src/contexts/project/adapters/in/create-draft-issue.input.ts`                    | `src/contexts/project/adapters/in/project-item/create-draft-issue.input.ts`                 |
| `src/contexts/project/adapters/in/create-project.functions.ts`                    | `src/routes/functions/project/project/create-project.functions.ts`                          |
| `src/contexts/project/adapters/in/create-project.http.server.ts`                  | `src/routes/api/handlers/project/project/create-project.http.server.ts`                     |
| `src/contexts/project/adapters/in/create-project.input.ts`                        | `src/contexts/project/adapters/in/project/create-project.input.ts`                          |
| `src/contexts/project/adapters/in/list-my-projects.functions.ts`                  | `src/routes/functions/project/project/list-my-projects.functions.ts`                        |
| `src/contexts/project/adapters/in/list-my-projects.http.server.ts`                | `src/routes/api/handlers/project/project/list-my-projects.http.server.ts`                   |
| `src/contexts/project/adapters/in/list-my-projects.input.ts`                      | `src/contexts/project/adapters/in/project/list-my-projects.input.ts`                        |
| `src/contexts/project/adapters/in/manage-issue-items.functions.ts`                | `src/routes/functions/project/project-item/manage-issue-items.functions.ts`                 |
| `src/contexts/project/adapters/in/manage-issue-items.http.server.ts`              | `src/routes/api/handlers/project/project-item/manage-issue-items.http.server.ts`            |
| `src/contexts/project/adapters/in/manage-issue-items.input.ts`                    | `src/contexts/project/adapters/in/project-item/manage-issue-items.input.ts`                 |
| `src/contexts/project/adapters/in/manage-project.functions.ts`                    | `src/routes/functions/project/project/manage-project.functions.ts`                          |
| `src/contexts/project/adapters/in/manage-project.http.server.ts`                  | `src/routes/api/handlers/project/project/manage-project.http.server.ts`                     |
| `src/contexts/project/adapters/in/manage-project.input.ts`                        | `src/contexts/project/adapters/in/project/manage-project.input.ts`                          |
| `src/contexts/project/adapters/in/manage-repository-links.functions.ts`           | `src/routes/functions/project/repository-link/manage-repository-links.functions.ts`         |
| `src/contexts/project/adapters/in/manage-repository-links.input.ts`               | `src/contexts/project/adapters/in/repository-link/manage-repository-links.input.ts`         |
| `src/contexts/project/adapters/in/manage-views.functions.ts`                      | `src/routes/functions/project/project-view/manage-views.functions.ts`                       |
| `src/contexts/project/adapters/in/manage-views.input.ts`                          | `src/contexts/project/adapters/in/project-view/manage-views.input.ts`                       |
| `src/contexts/project/adapters/in/read-public-container.functions.ts`             | `src/routes/functions/project/project/read-public-container.functions.ts`                   |
| `src/contexts/project/adapters/in/read-public-container.http.server.ts`           | `src/routes/api/handlers/project/project/read-public-container.http.server.ts`              |
| `src/contexts/project/adapters/in/read-public-container.input.ts`                 | `src/contexts/project/adapters/in/project/read-public-container.input.ts`                   |
| `src/contexts/project/adapters/in/set-item-archived.functions.ts`                 | `src/routes/functions/project/project-item/set-item-archived.functions.ts`                  |
| `src/contexts/project/adapters/in/set-item-archived.input.ts`                     | `src/contexts/project/adapters/in/project-item/set-item-archived.input.ts`                  |
| `src/contexts/project/adapters/in/set-visibility.functions.ts`                    | `src/routes/functions/project/project/set-visibility.functions.ts`                          |
| `src/contexts/project/adapters/in/set-visibility.input.ts`                        | `src/contexts/project/adapters/in/project/set-visibility.input.ts`                          |
| `src/contexts/project/adapters/out/firestore-project.server.ts`                   | `src/bootstrap/dependencies/project/firestore/project.server.ts`                            |
| `src/contexts/project/adapters/out/firestore-repository-links.server.ts`          | `src/infrastructure/persistence/project/firestore/repository-links.server.ts`               |
| `src/contexts/project/application/commands/convert-draft-issue.ts`                | `src/contexts/project/application/commands/project-item/convert-draft-issue.ts`             |
| `src/contexts/project/application/commands/create-draft-issue.ts`                 | `src/contexts/project/application/commands/project-item/create-draft-issue.ts`              |
| `src/contexts/project/application/commands/manage-issue-items.ts`                 | `src/contexts/project/application/commands/project-item/manage-issue-items.ts`              |
| `src/contexts/project/application/commands/manage-repository-links.ts`            | `src/contexts/project/application/commands/repository-link/manage-repository-links.ts`      |
| `src/contexts/project/application/commands/manage-views.ts`                       | `src/contexts/project/application/commands/project-view/manage-views.ts`                    |
| `src/contexts/project/application/commands/set-item-archived.ts`                  | `src/contexts/project/application/commands/project-item/set-item-archived.ts`               |
| `src/contexts/project/application/commands/set-visibility.ts`                     | `src/contexts/project/application/commands/project/set-visibility.ts`                       |
| `src/contexts/project/application/ports/out/convert-draft-issue.ts`               | `src/contexts/project/application/ports/out/project-item/convert-draft-issue.ts`            |
| `src/contexts/project/application/ports/out/create-draft-issue.ts`                | `src/contexts/project/application/ports/out/project-item/create-draft-issue.ts`             |
| `src/contexts/project/application/ports/out/list-my-projects.ts`                  | `src/contexts/project/application/ports/out/project/list-my-projects.ts`                    |
| `src/contexts/project/application/ports/out/manage-issue-items.ts`                | `src/contexts/project/application/ports/out/project-item/manage-issue-items.ts`             |
| `src/contexts/project/application/ports/out/manage-repository-links.ts`           | `src/contexts/project/application/ports/out/repository-link/manage-repository-links.ts`     |
| `src/contexts/project/application/ports/out/manage-views.ts`                      | `src/contexts/project/application/ports/out/project-view/manage-views.ts`                   |
| `src/contexts/project/application/ports/out/set-item-archived.ts`                 | `src/contexts/project/application/ports/out/project-item/set-item-archived.ts`              |
| `src/contexts/project/application/ports/out/set-visibility.ts`                    | `src/contexts/project/application/ports/out/project/set-visibility.ts`                      |
| `src/contexts/project/application/queries/list-my-projects.ts`                    | `src/contexts/project/application/queries/project/list-my-projects.ts`                      |
| `src/contexts/project/application/queries/read-public-container.ts`               | `src/contexts/project/application/queries/project/read-public-container.ts`                 |
| `src/contexts/project/composition/convert-draft-issue.server.ts`                  | `src/bootstrap/operations/project/project-item/convert-draft-issue.server.ts`               |
| `src/contexts/project/composition/create-draft-issue.server.ts`                   | `src/bootstrap/operations/project/project-item/create-draft-issue.server.ts`                |
| `src/contexts/project/composition/create-project.server.ts`                       | `src/bootstrap/operations/project/project/create-project.server.ts`                         |
| `src/contexts/project/composition/list-my-projects.server.ts`                     | `src/bootstrap/operations/project/project/list-my-projects.server.ts`                       |
| `src/contexts/project/composition/manage-issue-items.server.ts`                   | `src/bootstrap/operations/project/project-item/manage-issue-items.server.ts`                |
| `src/contexts/project/composition/manage-project.server.ts`                       | `src/bootstrap/operations/project/project/manage-project.server.ts`                         |
| `src/contexts/project/composition/manage-repository-links.server.ts`              | `src/bootstrap/operations/project/repository-link/manage-repository-links.server.ts`        |
| `src/contexts/project/composition/manage-views.server.ts`                         | `src/bootstrap/operations/project/project-view/manage-views.server.ts`                      |
| `src/contexts/project/composition/read-public-container.server.ts`                | `src/bootstrap/operations/project/project/read-public-container.server.ts`                  |
| `src/contexts/project/composition/set-item-archived.server.ts`                    | `src/bootstrap/operations/project/project-item/set-item-archived.server.ts`                 |
| `src/contexts/project/composition/set-visibility.server.ts`                       | `src/bootstrap/operations/project/project/set-visibility.server.ts`                         |
| `src/contexts/project/tests/application/convert-draft-issue.test.ts`              | `src/contexts/project/tests/integration/project-item/convert-draft-issue.test.ts`           |
| `src/contexts/project/tests/application/create-draft-issue.test.ts`               | `src/contexts/project/tests/integration/project-item/create-draft-issue.test.ts`            |
| `src/contexts/project/tests/application/list-my-projects.test.ts`                 | `src/contexts/project/tests/integration/project/list-my-projects.test.ts`                   |
| `src/contexts/project/tests/application/manage-issue-items.test.ts`               | `src/contexts/project/tests/application/project-item/manage-issue-items.test.ts`            |
| `src/contexts/project/tests/application/manage-repository-links.test.ts`          | `src/contexts/project/tests/integration/repository-link/manage-repository-links.test.ts`    |
| `src/contexts/project/tests/application/manage-views.test.ts`                     | `src/contexts/project/tests/integration/project-view/manage-views.test.ts`                  |
| `src/contexts/project/tests/application/project-lifecycle.test.ts`                | `src/contexts/project/tests/integration/project/project-lifecycle.test.ts`                  |
| `src/contexts/project/tests/application/read-public-container.test.ts`            | `src/contexts/project/tests/application/project/read-public-container.test.ts`              |
| `src/contexts/project/tests/application/set-item-archived.test.ts`                | `src/contexts/project/tests/integration/project-item/set-item-archived.test.ts`             |
| `src/contexts/project/tests/application/set-visibility.test.ts`                   | `src/contexts/project/tests/integration/project/set-visibility.test.ts`                     |
| `src/contexts/project/ui/add-issue-to-project.tsx`                                | `src/app/features/project/project-item/add-issue-to-project.tsx`                            |
| `src/contexts/project/ui/convert-draft-issue.tsx`                                 | `src/app/features/project/project-item/convert-draft-issue.tsx`                             |
| `src/contexts/project/ui/create-draft-issue.tsx`                                  | `src/app/features/project/project-item/create-draft-issue.tsx`                              |
| `src/contexts/project/ui/create-project-form.tsx`                                 | `src/app/features/project/project/create-project-form.tsx`                                  |
| `src/contexts/project/ui/item-archive-button.tsx`                                 | `src/app/features/project/project-item/item-archive-button.tsx`                             |
| `src/contexts/project/ui/owner-projects.tsx`                                      | `src/app/features/project/project/owner-projects.tsx`                                       |
| `src/contexts/project/ui/project-items.tsx`                                       | `src/app/features/project/project-item/project-items.tsx`                                   |
| `src/contexts/project/ui/project-queries.ts`                                      | `src/app/features/project/project/project-queries.ts`                                       |
| `src/contexts/project/ui/project-settings.tsx`                                    | `src/app/features/project/project/project-settings.tsx`                                     |
| `src/contexts/project/ui/project-views.tsx`                                       | `src/app/features/project/views/project-views.tsx`                                          |
| `src/contexts/project/ui/repository-project-links.tsx`                            | `src/app/features/project/repository-link/repository-project-links.tsx`                     |
| `src/contexts/project/ui/sidebar-projects.tsx`                                    | `src/app/features/project/project/sidebar-projects.tsx`                                     |
| `src/contexts/repository/adapters/in/action-runs.http.server.ts`                  | `src/contexts/repository/adapters/in/actions/action-runs.http.server.ts`                    |
| `src/contexts/repository/adapters/in/download-file.http.server.ts`                | `src/routes/api/handlers/repository/file/download-file.http.server.ts`                      |
| `src/contexts/repository/adapters/in/label-target.ts`                             | `src/contexts/repository/contracts/operations/label/label-target.ts`                        |
| `src/contexts/repository/adapters/in/list-issues.http.server.ts`                  | `src/contexts/repository/adapters/in/issue/list-issues.http.server.ts`                      |
| `src/contexts/repository/adapters/in/list-issues.input.ts`                        | `src/contexts/repository/adapters/in/issue/list-issues.input.ts`                            |
| `src/contexts/repository/adapters/in/list-repositories.functions.ts`              | `src/routes/functions/repository/repository/list-repositories.functions.ts`                 |
| `src/contexts/repository/adapters/in/manage-access.http.server.ts`                | `src/routes/api/handlers/repository/access/manage-access.http.server.ts`                    |
| `src/contexts/repository/adapters/in/manage-access.input.ts`                      | `src/contexts/repository/contracts/operations/access/manage-access.input.ts`                |
| `src/contexts/repository/adapters/in/manage-discussions.functions.ts`             | `src/routes/functions/repository/discussion/manage-discussions.functions.ts`                |
| `src/contexts/repository/adapters/in/manage-discussions.input.ts`                 | `src/contexts/repository/contracts/operations/discussion/manage-discussions.input.ts`       |
| `src/contexts/repository/adapters/in/manage-issue-evidence.functions.ts`          | `src/routes/functions/repository/issue/manage-issue-evidence.functions.ts`                  |
| `src/contexts/repository/adapters/in/manage-issue-evidence.input.ts`              | `src/contexts/repository/contracts/operations/issue/manage-issue-evidence.input.ts`         |
| `src/contexts/repository/adapters/in/manage-issue-relations.functions.ts`         | `src/routes/functions/repository/issue/manage-issue-relations.functions.ts`                 |
| `src/contexts/repository/adapters/in/manage-issue-relations.input.ts`             | `src/contexts/repository/contracts/operations/issue/manage-issue-relations.input.ts`        |
| `src/contexts/repository/adapters/in/manage-issue.http.server.ts`                 | `src/routes/api/handlers/repository/issue/manage-issue.http.server.ts`                      |
| `src/contexts/repository/adapters/in/manage-issue.input.ts`                       | `src/contexts/repository/contracts/operations/issue/manage-issue.input.ts`                  |
| `src/contexts/repository/adapters/in/manage-labels.functions.ts`                  | `src/routes/functions/repository/label/manage-labels.functions.ts`                          |
| `src/contexts/repository/adapters/in/manage-labels.input.ts`                      | `src/contexts/repository/contracts/operations/label/manage-labels.input.ts`                 |
| `src/contexts/repository/adapters/in/manage-milestones.functions.ts`              | `src/routes/functions/repository/milestone/manage-milestones.functions.ts`                  |
| `src/contexts/repository/adapters/in/manage-milestones.input.ts`                  | `src/contexts/repository/contracts/operations/milestone/manage-milestones.input.ts`         |
| `src/contexts/repository/adapters/in/manage-repository.http.server.ts`            | `src/routes/api/handlers/repository/repository/manage-repository.http.server.ts`            |
| `src/contexts/repository/adapters/in/read-actions-usage.contract.ts`              | `src/contexts/repository/contracts/operations/actions/read-actions-usage.contract.ts`       |
| `src/contexts/repository/adapters/in/read-actions-usage.functions.ts`             | `src/routes/functions/repository/actions/read-actions-usage.functions.ts`                   |
| `src/contexts/repository/adapters/in/read-actions-usage.test.ts`                  | `src/contexts/repository/tests/contracts/actions/read-actions-usage.test.ts`                |
| `src/contexts/repository/adapters/in/read-discussions.functions.ts`               | `src/routes/functions/repository/discussion/read-discussions.functions.ts`                  |
| `src/contexts/repository/adapters/in/read-discussions.input.ts`                   | `src/contexts/repository/contracts/operations/discussion/read-discussions.input.ts`         |
| `src/contexts/repository/adapters/in/read-files.functions.ts`                     | `src/routes/functions/repository/file/read-files.functions.ts`                              |
| `src/contexts/repository/adapters/in/read-files.input.ts`                         | `src/contexts/repository/contracts/operations/file/read-files.input.ts`                     |
| `src/contexts/repository/adapters/in/read-labels.functions.ts`                    | `src/routes/functions/repository/label/read-labels.functions.ts`                            |
| `src/contexts/repository/adapters/in/read-labels.input.ts`                        | `src/contexts/repository/contracts/operations/label/read-labels.input.ts`                   |
| `src/contexts/repository/adapters/in/read-milestones.functions.ts`                | `src/routes/functions/repository/milestone/read-milestones.functions.ts`                    |
| `src/contexts/repository/adapters/in/read-milestones.input.ts`                    | `src/contexts/repository/contracts/operations/milestone/read-milestones.input.ts`           |
| `src/contexts/repository/adapters/in/read-public-container.contract.ts`           | `src/contexts/repository/contracts/operations/repository/read-public-container.contract.ts` |
| `src/contexts/repository/adapters/in/read-public-container.functions.ts`          | `src/routes/functions/repository/repository/read-public-container.functions.ts`             |
| `src/contexts/repository/adapters/in/read-public-container.http.server.ts`        | `src/routes/api/handlers/repository/repository/read-public-container.http.server.ts`        |
| `src/contexts/repository/adapters/in/read-public-container.test.ts`               | `src/contexts/repository/tests/contracts/repository/read-public-container.test.ts`          |
| `src/contexts/repository/adapters/in/read-pulse.functions.ts`                     | `src/routes/functions/repository/pulse/read-pulse.functions.ts`                             |
| `src/contexts/repository/adapters/in/read-stars.functions.ts`                     | `src/routes/functions/repository/star/read-stars.functions.ts`                              |
| `src/contexts/repository/adapters/in/read-stars.input.ts`                         | `src/contexts/repository/contracts/operations/star/read-stars.input.ts`                     |
| `src/contexts/repository/adapters/in/read-wiki.functions.ts`                      | `src/routes/functions/repository/wiki/read-wiki.functions.ts`                               |
| `src/contexts/repository/adapters/in/read-wiki.input.ts`                          | `src/contexts/repository/contracts/operations/wiki/read-wiki.input.ts`                      |
| `src/contexts/repository/adapters/in/recognize-issue-template.functions.ts`       | `src/routes/functions/repository/issue/recognize-issue-template.functions.ts`               |
| `src/contexts/repository/adapters/in/rename-wiki.functions.ts`                    | `src/routes/functions/repository/wiki/rename-wiki.functions.ts`                             |
| `src/contexts/repository/adapters/in/rename-wiki.input.ts`                        | `src/contexts/repository/adapters/in/wiki/rename-wiki.input.ts`                             |
| `src/contexts/repository/adapters/in/repositories.http.server.ts`                 | `src/routes/api/handlers/repository/repository/repositories.http.server.ts`                 |
| `src/contexts/repository/adapters/in/revise-wiki.functions.ts`                    | `src/routes/functions/repository/wiki/revise-wiki.functions.ts`                             |
| `src/contexts/repository/adapters/in/revise-wiki.input.ts`                        | `src/contexts/repository/adapters/in/wiki/revise-wiki.input.ts`                             |
| `src/contexts/repository/adapters/in/set-star.functions.ts`                       | `src/routes/functions/repository/star/set-star.functions.ts`                                |
| `src/contexts/repository/adapters/in/set-star.input.ts`                           | `src/contexts/repository/contracts/operations/star/set-star.input.ts`                       |
| `src/contexts/repository/adapters/in/set-visibility.functions.ts`                 | `src/routes/functions/repository/repository/set-visibility.functions.ts`                    |
| `src/contexts/repository/adapters/in/set-visibility.input.ts`                     | `src/contexts/repository/adapters/in/repository/set-visibility.input.ts`                    |
| `src/contexts/repository/adapters/in/transfer-repository.functions.ts`            | `src/routes/functions/repository/repository/transfer-repository.functions.ts`               |
| `src/contexts/repository/adapters/in/transfer-repository.input.ts`                | `src/contexts/repository/contracts/operations/repository/transfer-repository.input.ts`      |
| `src/contexts/repository/adapters/in/write-file.functions.ts`                     | `src/routes/functions/repository/file/write-file.functions.ts`                              |
| `src/contexts/repository/adapters/in/write-file.input.ts`                         | `src/contexts/repository/contracts/operations/file/write-file.input.ts`                     |
| `src/contexts/repository/adapters/out/account-owner.ts`                           | `src/infrastructure/persistence/repository/repository/account-owner.ts`                     |
| `src/contexts/repository/adapters/out/firestore-access.server.ts`                 | `src/bootstrap/dependencies/repository/firestore/access.server.ts`                          |
| `src/contexts/repository/adapters/out/firestore-action-run.server.ts`             | `src/bootstrap/dependencies/repository/firestore/action-run.server.ts`                      |
| `src/contexts/repository/adapters/out/firestore-attendance.server.ts`             | `src/contexts/repository/adapters/out/firestore/attendance.server.ts`                       |
| `src/contexts/repository/adapters/out/firestore-classifications.server.ts`        | `src/bootstrap/dependencies/repository/firestore/classifications.server.ts`                 |
| `src/contexts/repository/adapters/out/firestore-discussions.server.ts`            | `src/bootstrap/dependencies/repository/firestore/discussions.server.ts`                     |
| `src/contexts/repository/adapters/out/firestore-event-bus.server.ts`              | `src/infrastructure/messaging/event-bus/repository-event-bus.server.ts`                     |
| `src/contexts/repository/adapters/out/firestore-files.server.ts`                  | `src/bootstrap/dependencies/repository/firestore/files.server.ts`                           |
| `src/contexts/repository/adapters/out/firestore-issue.server.ts`                  | `src/bootstrap/dependencies/repository/firestore/issue.server.ts`                           |
| `src/contexts/repository/adapters/out/firestore-pulse.server.ts`                  | `src/bootstrap/dependencies/repository/firestore/pulse.server.ts`                           |
| `src/contexts/repository/adapters/out/firestore-relations.server.ts`              | `src/bootstrap/dependencies/repository/firestore/relations.server.ts`                       |
| `src/contexts/repository/adapters/out/firestore-repository.server.ts`             | `src/bootstrap/dependencies/repository/firestore/repository.server.ts`                      |
| `src/contexts/repository/adapters/out/firestore-stars.server.ts`                  | `src/bootstrap/dependencies/repository/firestore/stars.server.ts`                           |
| `src/contexts/repository/adapters/out/firestore-wiki.server.ts`                   | `src/bootstrap/dependencies/repository/firestore/wiki.server.ts`                            |
| `src/contexts/repository/application/commands/manage-access.ts`                   | `src/contexts/repository/application/commands/access/manage-access.ts`                      |
| `src/contexts/repository/application/commands/manage-discussions.ts`              | `src/contexts/repository/application/commands/discussion/manage-discussions.ts`             |
| `src/contexts/repository/application/commands/manage-issue-evidence.ts`           | `src/contexts/repository/application/commands/issue/manage-issue-evidence.ts`               |
| `src/contexts/repository/application/commands/manage-issue-relations.ts`          | `src/contexts/repository/application/commands/issue/manage-issue-relations.ts`              |
| `src/contexts/repository/application/commands/manage-issue.ts`                    | `src/contexts/repository/application/commands/issue/manage-issue.ts`                        |
| `src/contexts/repository/application/commands/manage-labels.ts`                   | `src/contexts/repository/application/commands/label/manage-labels.ts`                       |
| `src/contexts/repository/application/commands/manage-milestones.ts`               | `src/contexts/repository/application/commands/milestone/manage-milestones.ts`               |
| `src/contexts/repository/application/commands/rename-wiki.ts`                     | `src/contexts/repository/application/commands/wiki/rename-wiki.ts`                          |
| `src/contexts/repository/application/commands/revise-wiki.ts`                     | `src/contexts/repository/application/commands/wiki/revise-wiki.ts`                          |
| `src/contexts/repository/application/commands/set-star.ts`                        | `src/contexts/repository/application/commands/star/set-star.ts`                             |
| `src/contexts/repository/application/commands/set-visibility.ts`                  | `src/contexts/repository/application/commands/repository/set-visibility.ts`                 |
| `src/contexts/repository/application/commands/transfer-repository.ts`             | `src/contexts/repository/application/commands/repository/transfer-repository.ts`            |
| `src/contexts/repository/application/commands/write-file.ts`                      | `src/contexts/repository/application/commands/file/write-file.ts`                           |
| `src/contexts/repository/application/ports/out/list-issues.ts`                    | `src/contexts/repository/application/ports/out/issue/list-issues.ts`                        |
| `src/contexts/repository/application/ports/out/manage-access.ts`                  | `src/contexts/repository/application/ports/out/access/manage-access.ts`                     |
| `src/contexts/repository/application/ports/out/manage-discussions.ts`             | `src/contexts/repository/application/ports/out/discussion/manage-discussions.ts`            |
| `src/contexts/repository/application/ports/out/manage-issue-evidence.ts`          | `src/contexts/repository/application/ports/out/issue/manage-issue-evidence.ts`              |
| `src/contexts/repository/application/ports/out/manage-issue-relations.ts`         | `src/contexts/repository/application/ports/out/issue/manage-issue-relations.ts`             |
| `src/contexts/repository/application/ports/out/manage-issue.ts`                   | `src/contexts/repository/application/ports/out/issue/manage-issue.ts`                       |
| `src/contexts/repository/application/ports/out/manage-labels.ts`                  | `src/contexts/repository/application/ports/out/label/manage-labels.ts`                      |
| `src/contexts/repository/application/ports/out/manage-milestones.ts`              | `src/contexts/repository/application/ports/out/milestone/manage-milestones.ts`              |
| `src/contexts/repository/application/ports/out/named-access.ts`                   | `src/contexts/repository/application/ports/out/access/named-access.ts`                      |
| `src/contexts/repository/application/ports/out/read-action-runs.ts`               | `src/contexts/repository/application/ports/out/actions/read-action-runs.ts`                 |
| `src/contexts/repository/application/ports/out/read-discussions.ts`               | `src/contexts/repository/application/ports/out/discussion/read-discussions.ts`              |
| `src/contexts/repository/application/ports/out/read-files.ts`                     | `src/contexts/repository/application/ports/out/file/read-files.ts`                          |
| `src/contexts/repository/application/ports/out/read-labels.ts`                    | `src/contexts/repository/application/ports/out/label/read-labels.ts`                        |
| `src/contexts/repository/application/ports/out/read-milestones.ts`                | `src/contexts/repository/application/ports/out/milestone/read-milestones.ts`                |
| `src/contexts/repository/application/ports/out/read-stars.ts`                     | `src/contexts/repository/application/ports/out/star/read-stars.ts`                          |
| `src/contexts/repository/application/ports/out/read-wiki.ts`                      | `src/contexts/repository/application/ports/out/wiki/read-wiki.ts`                           |
| `src/contexts/repository/application/ports/out/rename-wiki.ts`                    | `src/contexts/repository/application/ports/out/wiki/rename-wiki.ts`                         |
| `src/contexts/repository/application/ports/out/revise-wiki.ts`                    | `src/contexts/repository/application/ports/out/wiki/revise-wiki.ts`                         |
| `src/contexts/repository/application/ports/out/set-star.ts`                       | `src/contexts/repository/application/ports/out/star/set-star.ts`                            |
| `src/contexts/repository/application/ports/out/set-visibility.ts`                 | `src/contexts/repository/application/ports/out/repository/set-visibility.ts`                |
| `src/contexts/repository/application/ports/out/transfer-repository.ts`            | `src/contexts/repository/application/ports/out/repository/transfer-repository.ts`           |
| `src/contexts/repository/application/ports/out/write-file.ts`                     | `src/contexts/repository/application/ports/out/file/write-file.ts`                          |
| `src/contexts/repository/application/queries/list-issues.ts`                      | `src/contexts/repository/application/queries/issue/list-issues.ts`                          |
| `src/contexts/repository/application/queries/read-action-runs.ts`                 | `src/contexts/repository/application/queries/actions/read-action-runs.ts`                   |
| `src/contexts/repository/application/queries/read-discussions.ts`                 | `src/contexts/repository/application/queries/discussion/read-discussions.ts`                |
| `src/contexts/repository/application/queries/read-files.ts`                       | `src/contexts/repository/application/queries/file/read-files.ts`                            |
| `src/contexts/repository/application/queries/read-labels.ts`                      | `src/contexts/repository/application/queries/label/read-labels.ts`                          |
| `src/contexts/repository/application/queries/read-milestones.ts`                  | `src/contexts/repository/application/queries/milestone/read-milestones.ts`                  |
| `src/contexts/repository/application/queries/read-public-container.ts`            | `src/contexts/repository/application/queries/repository/read-public-container.ts`           |
| `src/contexts/repository/application/queries/read-stars.ts`                       | `src/contexts/repository/application/queries/star/read-stars.ts`                            |
| `src/contexts/repository/application/queries/read-wiki.ts`                        | `src/contexts/repository/application/queries/wiki/read-wiki.ts`                             |
| `src/contexts/repository/application/queries/select-issue-view.ts`                | `src/contexts/repository/application/queries/issue/select-issue-view.ts`                    |
| `src/contexts/repository/composition/action-runs.server.ts`                       | `src/bootstrap/operations/repository/actions/action-runs.server.ts`                         |
| `src/contexts/repository/composition/download-file.server.ts`                     | `src/bootstrap/operations/repository/file/download-file.server.ts`                          |
| `src/contexts/repository/composition/list-issues.server.ts`                       | `src/bootstrap/operations/repository/issue/list-issues.server.ts`                           |
| `src/contexts/repository/composition/manage-access.server.ts`                     | `src/bootstrap/operations/repository/access/manage-access.server.ts`                        |
| `src/contexts/repository/composition/manage-discussions.server.ts`                | `src/bootstrap/operations/repository/discussion/manage-discussions.server.ts`               |
| `src/contexts/repository/composition/manage-issue-evidence.server.ts`             | `src/bootstrap/operations/repository/issue/manage-issue-evidence.server.ts`                 |
| `src/contexts/repository/composition/manage-issue-relations.server.ts`            | `src/bootstrap/operations/repository/issue/manage-issue-relations.server.ts`                |
| `src/contexts/repository/composition/manage-labels.server.ts`                     | `src/bootstrap/operations/repository/label/manage-labels.server.ts`                         |
| `src/contexts/repository/composition/manage-milestones.server.ts`                 | `src/bootstrap/operations/repository/milestone/manage-milestones.server.ts`                 |
| `src/contexts/repository/composition/manage-repository.server.ts`                 | `src/bootstrap/operations/repository/repository/manage-repository.server.ts`                |
| `src/contexts/repository/composition/read-actions-usage.server.ts`                | `src/bootstrap/operations/repository/actions/read-actions-usage.server.ts`                  |
| `src/contexts/repository/composition/read-discussions.server.ts`                  | `src/bootstrap/operations/repository/discussion/read-discussions.server.ts`                 |
| `src/contexts/repository/composition/read-files.server.ts`                        | `src/bootstrap/operations/repository/file/read-files.server.ts`                             |
| `src/contexts/repository/composition/read-labels.server.ts`                       | `src/bootstrap/operations/repository/label/read-labels.server.ts`                           |
| `src/contexts/repository/composition/read-milestones.server.ts`                   | `src/bootstrap/operations/repository/milestone/read-milestones.server.ts`                   |
| `src/contexts/repository/composition/read-public-container.server.ts`             | `src/bootstrap/operations/repository/repository/read-public-container.server.ts`            |
| `src/contexts/repository/composition/read-pulse.server.ts`                        | `src/bootstrap/operations/repository/pulse/read-pulse.server.ts`                            |
| `src/contexts/repository/composition/read-stars.server.ts`                        | `src/bootstrap/operations/repository/star/read-stars.server.ts`                             |
| `src/contexts/repository/composition/read-wiki.server.ts`                         | `src/bootstrap/operations/repository/wiki/read-wiki.server.ts`                              |
| `src/contexts/repository/composition/rename-wiki.server.ts`                       | `src/bootstrap/operations/repository/wiki/rename-wiki.server.ts`                            |
| `src/contexts/repository/composition/repositories.server.ts`                      | `src/bootstrap/operations/repository/repository/repositories.server.ts`                     |
| `src/contexts/repository/composition/revise-wiki.server.ts`                       | `src/bootstrap/operations/repository/wiki/revise-wiki.server.ts`                            |
| `src/contexts/repository/composition/set-star.server.ts`                          | `src/bootstrap/operations/repository/star/set-star.server.ts`                               |
| `src/contexts/repository/composition/set-visibility.server.ts`                    | `src/bootstrap/operations/repository/repository/set-visibility.server.ts`                   |
| `src/contexts/repository/composition/transfer-repository.server.ts`               | `src/bootstrap/operations/repository/repository/transfer-repository.server.ts`              |
| `src/contexts/repository/composition/write-file.server.ts`                        | `src/bootstrap/operations/repository/file/write-file.server.ts`                             |
| `src/contexts/repository/tests/application/list-issues.test.ts`                   | `src/contexts/repository/tests/application/issue/list-issues.test.ts`                       |
| `src/contexts/repository/tests/application/manage-access.test.ts`                 | `src/contexts/repository/tests/application/access/manage-access.test.ts`                    |
| `src/contexts/repository/tests/application/manage-discussions.test.ts`            | `src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts`           |
| `src/contexts/repository/tests/application/manage-issue-evidence.test.ts`         | `src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts`             |
| `src/contexts/repository/tests/application/manage-issue-relations.test.ts`        | `src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts`            |
| `src/contexts/repository/tests/application/manage-issue.test.ts`                  | `src/contexts/repository/tests/application/issue/manage-issue.test.ts`                      |
| `src/contexts/repository/tests/application/manage-labels.test.ts`                 | `src/contexts/repository/tests/integration/label/manage-labels.test.ts`                     |
| `src/contexts/repository/tests/application/manage-milestones.test.ts`             | `src/contexts/repository/tests/integration/milestone/manage-milestones.test.ts`             |
| `src/contexts/repository/tests/application/read-discussions.test.ts`              | `src/contexts/repository/tests/application/discussion/read-discussions.test.ts`             |
| `src/contexts/repository/tests/application/read-files.test.ts`                    | `src/contexts/repository/tests/integration/file/read-files.test.ts`                         |
| `src/contexts/repository/tests/application/read-labels.test.ts`                   | `src/contexts/repository/tests/application/label/read-labels.test.ts`                       |
| `src/contexts/repository/tests/application/read-milestones.test.ts`               | `src/contexts/repository/tests/application/milestone/read-milestones.test.ts`               |
| `src/contexts/repository/tests/application/read-public-container.test.ts`         | `src/contexts/repository/tests/application/repository/read-public-container.test.ts`        |
| `src/contexts/repository/tests/application/read-pulse.test.ts`                    | `src/contexts/repository/tests/integration/pulse/read-pulse.test.ts`                        |
| `src/contexts/repository/tests/application/read-stars.test.ts`                    | `src/contexts/repository/tests/application/star/read-stars.test.ts`                         |
| `src/contexts/repository/tests/application/read-wiki.test.ts`                     | `src/contexts/repository/tests/application/wiki/read-wiki.test.ts`                          |
| `src/contexts/repository/tests/application/rename-wiki.test.ts`                   | `src/contexts/repository/tests/integration/wiki/rename-wiki.test.ts`                        |
| `src/contexts/repository/tests/application/revise-wiki.test.ts`                   | `src/contexts/repository/tests/integration/wiki/revise-wiki.test.ts`                        |
| `src/contexts/repository/tests/application/select-issue-view.test.ts`             | `src/contexts/repository/tests/application/issue/select-issue-view.test.ts`                 |
| `src/contexts/repository/tests/application/set-star.test.ts`                      | `src/contexts/repository/tests/integration/star/set-star.test.ts`                           |
| `src/contexts/repository/tests/application/set-visibility.test.ts`                | `src/contexts/repository/tests/integration/repository/set-visibility.test.ts`               |
| `src/contexts/repository/tests/application/transfer-repository.test.ts`           | `src/contexts/repository/tests/integration/repository/transfer-repository.test.ts`          |
| `src/contexts/repository/tests/application/write-file.test.ts`                    | `src/contexts/repository/tests/integration/file/write-file.test.ts`                         |
| `src/contexts/repository/tests/domain/repository.test.ts`                         | `src/contexts/repository/tests/domain/repository/repository.test.ts`                        |
| `src/contexts/repository/ui/actions-usage.tsx`                                    | `src/app/features/repository/actions/actions-usage.tsx`                                     |
| `src/contexts/repository/ui/issue-evidence.tsx`                                   | `src/app/features/repository/issue/issue-evidence.tsx`                                      |
| `src/contexts/repository/ui/issue-queries.ts`                                     | `src/app/features/repository/issue/issue-queries.ts`                                        |
| `src/contexts/repository/ui/issue-relations.tsx`                                  | `src/app/features/repository/issue/issue-relations.tsx`                                     |
| `src/contexts/repository/ui/issue-templates.tsx`                                  | `src/app/features/repository/issue/issue-templates.tsx`                                     |
| `src/contexts/repository/ui/named-access.tsx`                                     | `src/app/features/repository/access/named-access.tsx`                                       |
| `src/contexts/repository/ui/profile-repositories.tsx`                             | `src/app/features/repository/repository/profile-repositories.tsx`                           |
| `src/contexts/repository/ui/pulse-chart.tsx`                                      | `src/app/features/repository/pulse/pulse-chart.tsx`                                         |
| `src/contexts/repository/ui/repository-access.tsx`                                | `src/app/features/repository/access/repository-access.tsx`                                  |
| `src/contexts/repository/ui/repository-actions.tsx`                               | `src/app/features/repository/actions/repository-actions.tsx`                                |
| `src/contexts/repository/ui/repository-attendance.tsx`                            | `src/contexts/repository/ui/attendance/repository-attendance.tsx`                           |
| `src/contexts/repository/ui/repository-directory.tsx`                             | `src/app/features/repository/repository/repository-directory.tsx`                           |
| `src/contexts/repository/ui/repository-discussions.tsx`                           | `src/app/features/repository/discussion/repository-discussions.tsx`                         |
| `src/contexts/repository/ui/repository-files.tsx`                                 | `src/app/features/repository/file/repository-files.tsx`                                     |
| `src/contexts/repository/ui/repository-issues.css`                                | `src/app/features/repository/issue/repository-issues.css`                                   |
| `src/contexts/repository/ui/repository-issues.tsx`                                | `src/app/features/repository/issue/repository-issues.tsx`                                   |
| `src/contexts/repository/ui/repository-labels.tsx`                                | `src/app/features/repository/label/repository-labels.tsx`                                   |
| `src/contexts/repository/ui/repository-milestones.tsx`                            | `src/app/features/repository/milestone/repository-milestones.tsx`                           |
| `src/contexts/repository/ui/repository-pulse.tsx`                                 | `src/app/features/repository/pulse/repository-pulse.tsx`                                    |
| `src/contexts/repository/ui/repository-queries.ts`                                | `src/app/features/repository/repository/repository-queries.ts`                              |
| `src/contexts/repository/ui/repository-settings.tsx`                              | `src/app/features/repository/repository/repository-settings.tsx`                            |
| `src/contexts/repository/ui/repository-stars.tsx`                                 | `src/app/features/repository/star/repository-stars.tsx`                                     |
| `src/contexts/repository/ui/repository-wiki.tsx`                                  | `src/app/features/repository/wiki/repository-wiki.tsx`                                      |
| `src/contexts/repository/ui/settings-panel.ts`                                    | `src/app/features/repository/repository/settings-panel.ts`                                  |
| `src/contexts/repository/ui/sidebar-repositories.tsx`                             | `src/app/features/repository/repository/sidebar-repositories.tsx`                           |
| `src/infrastructure/integrations/openai/issue-template-recognition.server.ts`     | `src/infrastructure/integrations/openai/recognition/issue-template-recognition.server.ts`   |
| `src/infrastructure/integrations/openai/recognition.server.ts`                    | `src/infrastructure/integrations/openai/recognition/recognition.server.ts`                  |
