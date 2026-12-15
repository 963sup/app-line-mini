# Project Item 領域契約

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

- 正式收錄以 (projectId, issueId) 唯一，寫入須原子防止並行重複收錄。
- Project 定義欄位，Item 保存欄位值與來源 Issue 的穩定引用。草稿內容由 Project 維護。轉正時在同一交易建立目的 Repository 的 Issue 並繫結原 Item，保留排序與欄位值。之後由 Repository 提供來源內容。
- 收錄需 Project 管理權及來源 Issue 讀取權。讀取、搜尋、計數、通知、匯出及快取須遵守兩端的有效權限。修改來源欄位須通過來源寫入授權。
- 移除項目時只處理收錄與專案欄位。跨庫收錄不要求先建立 Repository 頁面的 Project 連結。移除導覽連結時保留既有項目。
- 封存只將項目移出一般專案視圖，保留收錄及欄位值供還原。刪除收錄是獨立操作，保留原始 Issue。[GitHub 封存項目](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/archiving-items-from-your-project)
- Project 具管理權者可解除已無來源讀取權的收錄。透過 Project 作用域內的操作識別處理，回應不揭露來源資訊。

- 草稿標題與本文可獨立以內容版本編輯；轉正保留最新內容及 Project 欄位。刪除草稿不可轉正、還原或再寫欄位，重送建立請求不可復活。

## 規劃狀態與來源狀態

- 現行 Status 是 Project 自有的單選欄位。變更 Item 的規劃狀態不改寫 Issue 的開關狀態或結案原因。[欄位與狀態驗收](../../tests/integration/project-field/manage-fields.test.ts)

### 尚未啟用的狀態同步

- 以下是目標設計。Issue 狀態同步預設關閉。啟用後僅對同 Owner 來源依狀態名稱配對，忽略大小寫、多餘空格與表情符號。來源變更找不到對應選項時保留項目值。移動至未配對或 Duplicate 選項不改來源；Duplicate 須由來源操作指定重複對象。來源寫入遭拒時回到來源對應選項。內建狀態工作流程優先使用匹配選項，缺少匹配時依工作流程配置。從同步欄位編輯時，經來源命令與授權變更 Issue。獨立欄位只由 Project 用例或已配置工作流程更新。

## 驗收

- 驗收跨 Owner 收錄、同一資源收錄於不同 Project、同一 Project 重送與並行收錄、來源撤權，以及解除收錄和刪除 Project 後來源 Issue 仍存在。

[對應驗收](../../tests/application/project-item/manage-issue-items.test.ts)
