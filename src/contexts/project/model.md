# Project 領域模型

## 容器與工作身分

Project 根有穩定 ID 與 Owner 內編號；名稱、生命週期及摘要可見性由專案控制。建立收據將 Owner、操作者及請求和建立結果關聯；改名或重新開啟延續原識別。刪除保留編號治理。[專案規則](domain/project/project.ts) · [生命週期](tests/integration/project/project-lifecycle.test.ts)

Item 是專案內實體。草稿持有自己的文字。轉正時同一交易依目的 Repository 的 Issue 建立資格建立來源，並以 Project 管理資格將原 Item 改為指向來源的關係。列出 Item 時依當前來源權限解析標題、編號及狀態；取消收錄後重送舊轉換不能重建關係。封存旗標只影響專案中的 Item。Project–Repository 導覽 Link 限同 Owner，Item 收錄可跨 Owner，兩者有獨立生命週期。[Item 模型與驗收](domain/project-item/README.md) · [導覽關係](domain/repository-link/repository-link.ts)

View 是以自身 ID 與版本維護的設定實體，Filter、Sort、Layout 為值。已接線的儲存表格視圖以版本防止過期覆寫。讀取視圖仍從有權項目構成。型別保留的版型值不代表已交付 UI。欄位、Iteration 與專案 Workflow 的目標由[交付表](CONTEXT.md#實作基準與目標模型)維護；來源 Issue 事件及建立結果歸 Repository。[View](domain/project-view/project-view.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

**邊界裁定。** `project-item` 維護草稿與收錄語意，「已解析項目」由查詢 Port 表達。寫入只認 Item 身分與來源定位，讀取按觀看者取得 Issue 欄位。`repository-link` 的同 Owner 規則僅適用導覽。`project-view` 的版本只保護設定；編輯 View 不需對每一筆 Issue 加鎖。四個現行模組均留在 Project。草稿轉正是具名跨域交易，未引入通用跨域事件。[草稿規則](domain/project-item/project-item.ts) · [轉正 Port](application/ports/out/project-item/convert-draft-issue.ts)

**Item 與讀取契約。** [草稿規則](domain/project-item/project-item.ts)保護來源 Item 寫入；[查詢 Port](application/ports/out/project/list-my-projects.ts)擁有 ProjectItem 投影，包含每次讀取依 Repository 資格解析的 Issue 欄位。轉正重送須指向由原草稿建立的 Issue，並重驗當前目的庫讀權。一般收錄保有自己的 Item 識別與操作入口。

## 工作清單

Project 獨立工作清單持有待辦和完成時間。來源 Repository 用來重驗目前管理權與歸屬世代，待辦保留未知日期和原始指派標籤。未結待辦可更新或清除到期日，寫入前比對目前日期。完成後拒絕再修改。[程式入口](application/commands/task/manage-project-task.ts)

群組設定以專案 ID 定位；顯示編號依 Owner 分區。 [群組綁定設計](../../../docs/design/line-group-interaction.md)

直接建立時由使用者選定可管理的 Repository，仍可無 Project ID。未結待辦可更名及改期，寫入檢查先前讀到的名稱與日期，以防並行覆蓋。

**個人待辦移交。** `project.task.moveToProject` 是明示移交而非複製：同一個人 Owner 的開啟 Project 必須有有效內建 Status／Todo；有期限時操作者明示選擇有效 Date Field。移交以原名稱與日期核對目前未完成、未指派的來源；原待辦保留不可再異動的移交收據 `movedTo`，原 ID 不可再用。目標使用穩定 Item ID、既有欄位預設值（Todo 覆蓋 Status 預設）及日期值。來源收據與草稿同一原生交易提交，不新增集合或雙寫可變事實；已移交來源不列出，重送只回傳當前有權的同一 Item，不因刪除而復活。已完成、指派文字、群組來源及跨 Owner 事項尚不具等價移交條件，拒絕移交；不掃描或修改正式歷史資料。

## Project Field

Field 與 Field Value 由 Project 所有。新增欄位使用同 Project 的穩定 ID，欄位名稱在 Project 內不重複，最多 50 個；單選選項 ID 在欄位內唯一。欄位定義透過版本更新名稱及選項；舊定義無版本時以 0 作為初始版本，新增欄位從 1 起算。選項允許增加、更名與重排，保留既有 Option ID；明示移除選項（包含 Iteration）以欄位定義版本與退役 ID 集合提交，不能復用舊 ID；現有項目引用失效後在授權投影中呈現 null 並保留原值版本，原始資料不回填。每欄最多 50 個有效選項及 1000 個退役 ID。刪除欄位以終止定義及保留識別實現，不改來源 Issue；欄位值在授權投影中排除已退役欄位，並拒絕後續值寫入。現行 50 筆上限包含退役識別，避免未核定的無限累積；保留值供後續保留與清除政策決策。Item 內版本化欄位值經交易驗證型別、欄位歸屬、來源讀權及目前版本。清除保留 null 與版本，草稿轉正保留值，解除收錄刪除 Item 自有值。摘要不讀欄位或值，來源 Issue 不受欄位異動影響。單選預設值在新建草稿及收錄 Issue 的交易內固定，修改預設不變更既有項目；移除預設選項時清除預設。Iteration 可指定起始日和持續天數產生三個明確且連續的週期，仍可自訂起訖與間隔。Roadmap 依設定引用日期欄位或 Iteration，未設定結束欄位時使用來源 Milestone 到期日；缺少日期或起訖矛盾列為未安排。視圖引用中的欄位不可退役。Iteration 週期由欄位定義持有，日期包含起訖日，不得重疊；Item 只保存週期 ID，日期修改不需改寫 Item。Board 引用本 Project 有效單選或 Iteration 欄位；移動卡片修改相同的 Field Value。Milestone 期限由來源授權查詢投影，不複製到 Project 欄位。
