# Project 視圖

視圖共用 Project 的項目與授權。現行 Table 支援已儲存名稱、標題篩選與排序。欄位持久化、分組、Board 與 Roadmap 的交付狀態依 [Project 章程](../../../../contexts/project/CONTEXT.md#實作基準與目標模型)。下方規則是對應能力實作時的驗收條件。

## Table（表格）

- 以 Project Item 為列，以可見的專案欄位與來源欄位為欄。使用該視圖已儲存的欄位顯示、篩選、排序及分組設定。
- 表格的行內編輯依欄位歸屬呼叫既有用例。
- 超過 60 列時使用 TanStack Virtual 減少畫面上的列，並提供完整表格切換。讀取權限與儲存視圖仍由 Project 用例決定。

## Board（看板）

- 以 Project Item 為卡片，依視圖選用的欄位分組。欄位值決定卡片所屬欄，未設定值的卡片可在未分組區查看。
- 跨欄移動以既有欄位更新用例提交。提交失敗時回復卡片位置並顯示結果。

## Roadmap（路線圖）

- 使用視圖選取的日期或迭代欄位，在時間軸上呈現 Project Item。未排程的項目保留可辨識且可操作的入口。
- 調整排程時透過既有欄位用例驗證日期範圍與迭代歸屬，再提交變更。

[GitHub Projects 視圖文件](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project)
