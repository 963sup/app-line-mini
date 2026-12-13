# Project 視圖

視圖共用 Project 的項目與授權。現行 Table 支援已儲存名稱、標題篩選與排序。欄位持久化、分組、Board 與 Roadmap 的交付狀態依 [Project 章程](../../../../contexts/project/CONTEXT.md#實作基準與目標模型)。下方區分目前的 Table 驗收與目標視圖。

## Table（表格）

預設 Table 和已儲存 Table 共用 `ProjectTableView`、TanStack Table 的 Row Model 與 Virtual。空專案保留表頭與新增草稿入口；預設表格的篩選、封存及 Item 詳情由 Router Search Params 保存，寬畫面詳情位於右側，窄畫面依序呈現。新增視圖位於共用 View Tabs，使用既有 ViewForm；已儲存視圖的篩選及排序設定在表格上方。新增草稿使用表格底部既有 Mutation，不另建資料來源。

以現有項目與授權驗證標題篩選、排序及超過 60 列時的虛擬顯示切換。表格只呈現真正存在的來源欄位；不把 Issue 結案原因當成 Project Status。已儲存視圖的項目連結仍導向預設 Table 的 Item 詳情。欄位顯示、分組及行內編輯的交付範圍見章程。

產品對照：[GitHub Quickstart](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/quickstart-for-projects)、[Table layout](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/customizing-the-table-layout)、[Filtering](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/filtering-projects)。本切片未新增 Field、Board、Roadmap 或 Workflow；不宣稱完整產品對齊。

### 欄位與分組接線後的驗收

- 以 Project Item 為列，以可見的專案欄位與來源欄位為欄。使用該視圖已儲存的欄位顯示、篩選、排序及分組設定。
- 表格的行內編輯依欄位歸屬呼叫既有用例。

## Board（看板，目標）

- 以 Project Item 為卡片，依視圖選用的欄位分組。欄位值決定卡片所屬欄，未設定值的卡片可在未分組區查看。
- 跨欄移動以既有欄位更新用例提交。提交失敗時回復卡片位置並顯示結果。

## Roadmap（路線圖，目標）

- 使用視圖選取的日期或迭代欄位，在時間軸上呈現 Project Item。未排程的項目保留可辨識且可操作的入口。
- 調整排程時透過既有欄位用例驗證日期範圍與迭代歸屬，再提交變更。

[GitHub Projects 視圖文件](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project)

## 自訂欄位切片（待驗收）

依 [GitHub Fields](https://docs.github.com/en/issues/planning-and-tracking-with-projects/understanding-fields) 在表格最右側建立 Text、Number、Date、Single select 欄位。預設與已儲存 Table 讀取同一份 Project 欄位定義及 Item 欄位值，儲存格使用 Popover、具名 Server Function 與 TanStack Mutation；非管理者只讀。保留清空及版本衝突。欄位表頭提供管理者更新名稱、增加／更名選項與確認刪除，使用同一個欄位 RPC；尚無選項移除、欄位篩選／排序、Iteration、Board 或 Roadmap，不以假資料呈現。
