# Repository 頁面與導覽契約

[資源基準](repository-resource-baseline.md)定義所有權、狀態與驗收門檻。本頁只維護產品入口、路由與接線位置。

## 定位與外框

Repository 側欄及 Profile 的 Repository 清單連到 `/repositories/$ownerId/$repositoryId`。Owner 與 Repository 使用穩定 ID；更名保留路徑。預設子頁為 `issues`。首頁舊有的 Repository 查詢參數已退出導覽契約。

[Repository Layout Route](../../src/routes/_workspace/repositories/$ownerId/$repositoryId/route.tsx)重用工作區外框和側欄。Loader 以所有者與穩定 ID 讀取可公開的標題。登入後使用 Repository 的伺服器授權清單。選定的 Repository 存在於該 Owner 的可讀清單時才組裝 Outlet。設定入口依既有管理能力顯示，直達設定路徑時再次檢查。現有讀寫端點繼續各自驗證 Session、資源與操作。移轉後返回新 Owner 下的同一 ID。舊 URL 不揭露資源名稱或目的地。

Repository 的 Projects 頁籤共用 Linked projects、Labels 與 Milestones 次導覽。標籤與里程碑由來源 Repository 維護。Documents 和 Contracts 是本產品的業務入口；Projects 頁籤列出可見的 Repository 導覽連結。 [GitHub Issues](https://docs.github.com/en/issues/tracking-your-work-with-issues) · [GitHub Projects 連結](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects)

## 頁面接線

以下路徑以 Repository Layout Route 為根。

| 路徑 | 頁面職責及接線 |
| --- | --- |
| `issues/` | Repository 的 Issue 清單、建立表單及展開操作，使用現有 [Issue 查詢](../features/repository.list-issues.md)與[操作契約](../features/repository.manage-issue.md)。 |
| `issues/$issueNumber` | 以庫內正整數定位 Issue。現階段從授權清單選取同一編號，重用指派、結案、重開及 Project 收錄 UI。清單擴充分頁時，須先提供同庫按編號查詢的正式契約。 |
| `labels` | [Label 管理](../features/repository.manage-labels.md)，同庫 Issue 詳情支援指派與解除。 |
| `milestones` | 建立、改期、關閉、重開及刪除[里程碑](../features/repository.manage-milestones.md)，Issue 詳情負責選擇或解除歸屬。 |
| `wiki`、`wiki/$slug?version=N` | Wiki 提供庫內頁面清單、建立、追加修訂與固定版本連結。[讀取](../features/repository.read-wiki.md) · [修訂](../features/repository.revise-wiki.md) |
| `discussions`、`discussions/$discussionNumber` | 來源庫內分類與討論清單；詳情提供留言、答案、標籤及開關。[討論契約](../features/repository.manage-discussions.md) |
| `pulse` | Insights 依來源庫讀取權統計近 7 或 30 個 UTC 日的 Issue 關閉事件、原因及不同 Issue 數，最近活動可連回 Issue。 |
| `documents` | 文件清單、檔案上傳及按穩定 ID 的版本詳情。使用 [查詢](../features/repository.read-documents.md)及[追加版本](../features/repository.write-document.md)契約。 |
| `contracts` | 使用 [Contract Context](../../src/contexts/contract/AGENTS.md) 的公開 UI 查詢與登錄已生效合約，詳情定位生效基準及證據版本。 |
| `actions` | 依來源庫當下的讀取權查看 All workflows 或指定 Workflow 的最近 50 筆使用者可見的 Workflow Run；Issue 關閉活動由 Pulse 呈現，詳情以 Run ID 定位。[Actions 規則](../../src/contexts/repository/domain/actions/AGENTS.md) |
| `projects` | 管理同 Owner 的 [Project 導覽連結](../features/project.manage-repository-links.md)。Project 本身依其 Owner 定位；[Issue 收錄](../features/project.manage-issue-items.md)繼續從已有操作入口執行。 |
| `settings` | 沿用 Repository 改名、空庫刪除及確認表單，並接入[封存及解除封存](resource-lifecycle.md#repository-封存)。組織存取管理沿用側欄的[管理入口](../features/repository.manage-access.md)。 |

未開放頁面僅顯示頁面職責與狀態。待載入的資源詳情及獨立操作頁，在有具名契約、可授權查詢及可驗收生命週期後才增加。改名、刪除確認及既有 Issue 命令維持在領域表單，沒有新增僅供表單的路由。

## 導覽與驗收規則

- **MUST** 新增業務能力先走 [Feature Contract 與生成器](feature-generation.md)。子 Route 使用 Context 公開 UI，路由樹由 TanStack 生成。
- **MUST** 驗收直達與重載、庫內編號定位、未開放頁面狀態、改名後 URL 保留、刪除後返回工作區和授權拒絕。
