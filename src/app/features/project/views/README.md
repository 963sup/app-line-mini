# Project 視圖

視圖共用 Project 的項目與授權。現行 Table 支援已儲存名稱、標題篩選與排序。欄位持久化、分組、Board 與 Roadmap 的交付狀態依 [Project 章程](../../../../contexts/project/CONTEXT.md#實作基準與目標模型)。下方區分目前的 Table 驗收與目標視圖。

## Table（表格）

以現有項目與授權驗證標題篩選、排序及超過 60 列時的虛擬顯示切換。欄位顯示、分組及行內編輯的交付範圍見章程。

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
