# 平台資源的新增、更新與刪除

平台操作依序解析輸入、確認可信身分與資源授權，再提交具名操作及回傳結果。IAM 依穩定的平台帳戶 ID 評估操作者。Session、LINE 身分與資料來源的驗收見[切換驗收](firebase-migration.md)。

| 資源 | 新增 | 更新與刪除 |
|---|---|---|
| User | 在指定官方帳號的一對一聊天確認註冊，之後在 MINI App 驗證同一身分登入 | POST `/api/user/profile`。使用 `{ action: "rename", name }` 更新本人的顯示名稱，使用 `{ action: "delete", confirm: true }` 刪除本人。 |
| Enterprise | `manage-owners` 的 `create`，以既有獨立 Organization 建立 | POST `/api/account/manage-owners`。使用 `rename` 或 `delete`，附 `accountId`、`expectedVersion`，更名另附 `name`。 |
| Organization | `manage-owners` 的 `create` | 同 Enterprise。 |
| Team | `manage-teams` 的 `create` | POST `/api/account/manage-teams`。使用 `rename` 或 `delete`，附 `accountId`、`teamId`、`expectedVersion`，更名另附 `name`。 |
| Repository | POST `/api/repository/` | POST `/api/repository/manage`。使用 `{ action: "rename", id, name }` 或 `{ action: "delete", id }`。若屬於組織，另附 `organizationId`。 |
| Issue | POST `/api/repository/manage-issue`，以 Repository 和請求識別開立 | 同入口以預期版本指派、關閉或重開。Project 收錄經 `/api/project/manage-issue-items`。 |
| Project | POST `/api/project/create-project` | POST `/api/project/manage`。使用 `{ action: "rename", id, title }` 或 `{ action: "delete", id }`。若屬於組織，另附 `organizationId`。 |

伺服器程式碼可用可信 `Principal` 呼叫具名操作。Repository 與 Project 各提供 `create`、`rename`、`delete` 對應的函式。Organization 與 Enterprise 共用 `createAccount`、`renameAccount`、`deleteAccount`。Organization Team 與 Enterprise Team 共用 `createTeam`、`renameTeam`、`deleteTeam`。HTTP 入口轉接同一組操作。[建立專案](../../src/contexts/project/composition/create-project.server.ts) · [建立儲存庫](../../src/contexts/repository/composition/repositories.server.ts) · [專案改名與刪除](../../src/contexts/project/composition/manage-project.server.ts) · [儲存庫改名與刪除](../../src/contexts/repository/composition/manage-repository.server.ts) · [帳戶操作](../../src/contexts/account/composition/manage-owners.server.ts) · [團隊操作](../../src/contexts/account/composition/manage-teams.server.ts)

## 刪除與移轉規則

- **MUST** 刪除 User 前退出 Enterprise 或 Organization 成員關係，並處理名下 Repository 和 Project。最後一位有效 Owner 須先交接或刪除工作區。刪除時撤銷 Firebase 登入，清理個人資料。重新註冊後須驗證舊權限與私人資料無法讀取。
- **MUST** 刪除工作區前處理名下 Repository 與 Project。刪除 Enterprise 前解除旗下 Organization 歸屬。刪除工作區時清理其團隊和成員關係。
- **MUST** 刪除 Team 前處理其子團隊及跨組織連結。
- **MUST NOT** 刪除仍有 Issue、文件版本、合約基準、討論、Wiki 修訂、有效 Label 或 Milestone 的 Repository。
- **MUST** Repository 移轉時驗證兩個工作區的管理權，保留來源及 Project 收錄，並撤回公開摘要。刪除空庫時清理墓碑、空討論分類與指向 Project 的導覽連結。
- **MUST** 刪除 Project 時清除其草稿和連結，保留來源 Repository 和已核發的專案編號。
- **MUST** 組織、企業與專案建立保存原始操作結果。同操作 ID 與同輸入可重讀原結果，改用不同輸入時回傳衝突。
- **MUST NOT** 因重送建立命令而恢復已刪除的資源。

雙方 Owner 可用 `unlink` 解除單一團隊連結，或用 `detach` 解除組織歸屬並清理企業團隊連結。兩個命令均要求組織的 `accountId` 與 `expectedVersion`，分別搭配 `teamId` 或 `enterpriseId`。

[資源生命週期整合測試](../../tests/integration/resource-lifecycle.test.ts)

## Repository 封存

設定頁的「封存 Repository」及「解除封存 Repository」呼叫既有同源 `POST /api/repository/manage`，提供 `id`、適用的 `organizationId` 及動作 `archive` 或 `unarchive`。成功回應為 `{ "status": "ok" }`。Session 提供操作者，Repository 授權與當下 Owner 版本適用於每次提交；重送同一目標狀態可成功。Repository 清單僅對已封存項目回傳 `archived: true`，既有項目缺少該欄位代表使用中。

封存保留穩定 ID、既有 Issue、授權及對外定位。來源 Issue 的新開立、指派、結案、重開及 Repository 改名在資料庫拒絕。已提交的開立請求仍可依既有冪等契約查得結果。個別的授權撤銷、空庫刪除與 Project 自有收錄操作沿用各自的規則。解除封存恢復原有寫入權限範圍。

封存、改名與 Issue 寫入以同一 Repository 為一致性邊界，提交前重檢目前狀態與授權。並行操作依 Firestore 交易的提交結果驗收。

- **MUST** 驗收封存前的 Issue 可讀、寫入遭拒、解除後授權寫入恢復，以及過期 Owner 版本與非 Owner 的操作無副作用。封存與 Issue 寫入交錯時，依提交順序驗證已封存狀態拒絕新寫入。[GitHub 封存說明](https://docs.github.com/en/repositories/archiving-a-github-repository/archiving-repositories) · [持久化驗收](../../tests/integration/repository-lifecycle.test.ts) · [瀏覽器驗收](../../tests/browser/repositories.spec.ts)
