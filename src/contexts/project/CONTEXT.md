# Project
Project 管理專案與所屬項目。個人工作區查詢以 Session 的使用者 ID 限制資料範圍。組織工作區依成員資格讀取，具有效擁有者身分者可建立。
同一 Owner 內專案編號唯一，每個草稿隸屬一個專案。沒有草稿的專案仍會出現在結果中。
[查詢驗收](tests/application/list-my-projects.test.ts) · [通用語言](language.md)

Issue 收錄以 Project 與來源 Issue 為唯一配對，與 Repository 導覽連結分開。驗收跨 Owner 收錄、重送、來源撤權、從 Project 解除後原 Issue 仍存在。[收錄契約](../../../docs/features/project.manage-issue-items.md)

## 已驗證的 Issue 收錄路徑

操作由 Project UI 發起。Server Function 和 HTTP Route 共用 Feature Contract 生成的接線、輸入解析及 Project 用例。伺服器從 Session 取得操作者。收錄先確認 Project 管理權，再確認 Repository Issue 的讀取權。持久化以 Project 與來源 Issue 的配對維持唯一；解除只寫入 Project 的收錄資料。來源 Issue 的所有權仍屬 Repository。可由 [Feature Contract](../../../docs/features/project.manage-issue-items.md) 追到端點、用例和測試。

## 實作基準與目標模型

| 概念 | 所有權、一致性與操作 | 目前交付 |
|---|---|---|
| Project | User 或 Organization 擁有的協作容器。Owner 內編號、建立意圖與名稱由 Project 維護。關閉可重開；刪除清除專案自有內容。 | 建立、查詢、改名、關閉、重開與刪除。刪除紀錄保留已核發編號。Owner 可公開或撤銷容器標題，來源資料另循來源權限。逐專案角色待開發。 |
| Project Item 與 Draft Issue | Item 是收錄身分。Draft Issue 是尚無來源 Repository 的專案內容。轉正需 Project 寫入及目的庫建立 Issue 資格，保留 Item 身分、排序與欄位。分段提交應以轉換意圖識別重試，來源已建立時只補繫結。 | [建立草稿](../../../docs/features/project.create-draft-issue.md)、草稿查詢、Issue 收錄與解除。[原子轉正](../../../docs/features/project.convert-draft-issue.md)保留 Item 身分。原草稿建立資料只用於辨識重送；清單在單次查詢中解析當前來源。[Item 封存與還原](../../../docs/features/project.set-item-archived.md)只改變專案呈現，草稿編輯待開發。 |
| Repository Link | 專案與同 Owner 庫的導覽關係。Item 可跨 Owner 收錄。解除導覽、解除收錄各有獨立效果。 | Repository 的 Projects 頁籤可連結、解除及重讀。參見[導覽連結契約](../../../docs/features/project.manage-repository-links.md)。 |
| Field、Field Value、Iteration | Field 是專案欄位定義，Value 是 Item 對該 Field 的型別化取值。同專案限定、單選選項歸屬、Iteration 所屬欄位與值寫入一併驗證。Iteration 設定維護時段，調整顯示名稱保留識別。 | 專案欄位與欄位值尚無持久化。來源標題、編號及結案原因從來源查詢投影。 |
| View、Filter、Sort、Group | View 保存版型與查詢設定。篩選、排序、分組是設定值。Table、Board、Roadmap 消費同一組獲授權的項目。刪除 View 僅清除該視圖設定。 | [已儲存表格視圖](../../../docs/features/project.manage-views.md)支援名稱、標題篩選及排序。分組、看板與路線圖待開發。 |
| Status、Workflow | Status 是單選規劃欄位。Workflow 是專案的事件、條件與具名動作設定。事件重送須有相同效果，執行時驗證現行權限。狀態同步的 Owner 與選項條件見 [Item 規則](domain/project-item/AGENTS.md)。 | 均待開發。Repository Actions 有獨立的執行模型。 |
| Insights | 圖表設定歸 Project，統計從有權讀取的項目導出。歷史趨勢須有帶時間的事實來源，並於讀取時套用可見範圍。 | 尚無圖表設定、歷史資料或正式報表。 |

領域型別 [Project](domain/project.ts) 目前描述清單讀取結果。Issue 標題出現在結果中，持久化收錄僅保存引用。文件及交易邊界見 [Firestore Adapter](adapters/out/firestore-project.server.ts)。定義欄位與視圖時，各自維護設定版本；欄位刪除與值寫入競爭時，提交結果必須排除失效引用。

### GitHub 對照與產品差異

GitHub 的 ProjectV2、ProjectV2Item、DraftIssue 與各類 FieldValue 支持分開定位容器、收錄與內容。CLI 分別提供 item-add、item-delete、item-archive、field-create、link 與 close。公開 Roadmap 可由同一專案切換已儲存視圖。本產品沿用此所有權與操作語意。目前只支援 Issue 與草稿，因為來源領域尚無 Pull Request。GitHub 的 Read、Write、Admin 與可見性是設計對照；現行組織成員讀取、有效 Owner 寫入的範圍較窄，必須等 IAM 有對應授權契約後才開放個別協作者。來源撤權後本產品省略受限 Issue，連計數及圖表也須遵守此資訊隔離決策。

[GitHub Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects) · [GraphQL Projects](https://docs.github.com/en/graphql/reference/projects) · [GitHub CLI](https://cli.github.com/manual/gh_project) · [公開 Roadmap](https://github.com/orgs/github/projects/4247/views/1)

## 網頁入口與接線

Project 容器以 `/projects/$ownerId/$projectNumber` 定位，名稱可變更。Layout 使用 Session 身分及 Owner 範圍共用清單 Query Options。頁首只呈現清單授權後取得的名稱。所有項目是即時清單；標題篩選與詳情面板分別用 URL 的 filter 與 item 保存。來源 Issue 連結使用授權查詢取得的來源 Owner、Repository 與庫內編號。

| 入口 | Project UI 與後續操作契約 |
|---|---|
| 容器首頁與視圖頁籤 | 首頁列出可見項目。以 View ID 建立頁籤並導向 views/$viewId。解析範圍限定所屬 Project；缺少已授權定義時顯示找不到視圖。Table、Board、Roadmap 由該定義選版型。 |
| View Toolbar | 首頁可篩選標題。已儲存視圖的 Filter、Sort、Group、Slice 與版型選擇由工具列選單承接，依 View 設定契約保存。 |
| Item Detail | 使用收錄 ID 開啟詳情，來源 Issue 可回原庫。收錄與解除沿用既有契約與入口。草稿建立後以 Item ID 開啟。轉正後同一 URL 可定位到來源 Issue。 |
| Insights | 固定頁面預留授權後的圖表與統計。 |
| Settings | 現階段限可管理的操作者。Field、Iteration、Workflow、成員與 Repository 連結將使用設定區的清單與操作表單，逐項接入正式契約。 |

實作入口見 [Layout Route](../../../src/routes/_workspace/projects/$ownerId/$projectNumber/route.tsx) 與[清單功能契約](../../../docs/features/project.list-my-projects.md)。視圖版型及操作規則由對應目錄 AGENTS.md 維護。

Settings 的改名與永久刪除表單共用既有管理用例與 HTTP 入口的輸入解析。Server Function 比對可信 Session 與表單所在身分，寫入時重驗 Owner 範圍。改名保留定位，刪除需明確確認，成功後返回原工作區。

關閉與重開保存項目、編號和設定。側欄預設顯示開啟中的專案，有關閉紀錄時可切換清單。兩個操作均帶 expectedVersion，提交處比對生命週期版本與當下 Owner 版本。舊版本重送拒絕寫入，重新讀取後可確認狀態。

[設定摘要可見性](../../../docs/features/project.set-visibility.md)後，訪客可從容器網址或[公開查詢](../../../docs/features/project.read-public-container.md)讀取標題。來源內容、收錄及成員資料維持原有授權。
