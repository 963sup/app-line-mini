# Project Item 領域契約

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

- 正式收錄以 (projectId, issueId) 唯一，寫入須原子防止並行重複收錄。
- Project 定義欄位，Item 保存欄位值與來源 Issue 的穩定引用。草稿內容由 Project 維護。轉正時在同一交易建立目的 Repository 的 Issue 並繫結原 Item，保留排序與欄位值。之後由 Repository 提供來源內容。
- 收錄需 Project 管理權及來源 Issue 讀取權。讀取、搜尋、計數、通知、匯出及快取須遵守兩端的有效權限。修改來源欄位須通過來源寫入授權。
- 移除項目時只處理收錄與專案欄位。跨庫收錄不要求先建立 Repository 頁面的 Project 連結。移除導覽連結時保留既有項目。

Listed → Archived : 移出一般視圖，保留收錄及欄位值；Archived → Listed : 還原；Listed → Removed : 獨立刪除收錄，保留原始 Issue。

[GitHub 封存項目](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/archiving-items-from-your-project)
- Project 具管理權者可解除已無來源讀取權的收錄。透過 Project 作用域內的操作識別處理，回應不揭露來源資訊。

- 建立收據以原標題辨識重送，改名或轉正後保留原 Item 身分。草稿標題與本文可獨立以內容版本編輯；轉正保留最新內容及 Project 欄位。刪除草稿不可轉正、還原或再寫欄位，重送建立請求不可復活。

## 規劃狀態與來源狀態

- 現行 Status 是 Project 自有的單選欄位。變更 Item 的規劃狀態不改寫 Issue 的開關狀態或結案原因。[欄位與狀態驗收](../../tests/integration/project-field/manage-fields.test.ts)

### 尚未啟用的狀態同步

- 以下是目標設計。Issue 狀態同步預設關閉。啟用後僅對同 Owner 來源依狀態名稱配對，忽略大小寫、多餘空格與表情符號。來源變更找不到對應選項時保留項目值。移動至未配對或 Duplicate 選項不改來源；Duplicate 須由來源操作指定重複對象。來源寫入遭拒時回到來源對應選項。內建狀態工作流程優先使用匹配選項，缺少匹配時依工作流程配置。從同步欄位編輯時，經來源命令與授權變更 Issue。獨立欄位只由 Project 用例或已配置工作流程更新。

## 驗收

- 驗收跨 Owner 收錄、同一資源收錄於不同 Project、同一 Project 重送與並行收錄、來源撤權，以及解除收錄和刪除 Project 後來源 Issue 仍存在。

[對應驗收](../../tests/application/project-item/manage-issue-items.test.ts)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

以下比較草稿用例呼叫寫入埠前的判斷。未通過權限檢查時，兩個用例都回傳 `forbidden`。

- 已授權的草稿操作 （建立）→ 標題有效？；標題有效？ （否）→ invalid；標題有效？ （是）→ 以修整後的標題建立。
- 已授權的草稿操作 （編輯）→ 標題有效且本文長度不超過 8192？；標題有效且本文長度不超過 8192？ （否）→ conflict；標題有效且本文長度不超過 8192？ （是）→ 傳入原命令與預期版本。
- 已授權的草稿操作 （刪除）→ 傳入原命令與預期版本；以修整後的標題建立 （取得 Item ID）→ ok；傳入原命令與預期版本 （寫入成功）→ ok。
- 以修整後的標題建立 （未取得 Item ID）→ conflict；傳入原命令與預期版本 （寫入埠回傳 false）→ conflict。

標題去除首尾空白後須為 1 至 512 個 UTF-16 碼元。只有建立成功時另回傳 Item ID。轉正時的身分與來源引用見[對照案例](#spec-對照案例)。

[建立草稿](../../application/commands/project-item/create-draft-issue.ts) · [編輯與刪除](../../application/commands/project-item/manage-draft.ts)

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

草稿轉成 Issue 後核對收錄身分與來源引用。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

草稿轉成 Issue：檢查收錄與目標 （首次轉正）→ Draft → Linked，保留 Item 身分、排序與欄位值；草稿轉成 Issue：檢查收錄與目標 （收錄已指向同一 Issue）→ 規劃 replay；仍須目的端確認；草稿轉成 Issue：檢查收錄與目標 （改指其他 Issue 或收錄不存在）→ reject；不改來源引用。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [project-item.ts](project-item.ts) · [相關測試](../../tests/integration/project-item/convert-draft-issue.test.ts)

[轉正與查詢驗收](../../tests/application/project-item/manage-issue-items.test.ts)涵蓋改指其他 Issue、移轉 Owner、目的庫不符、來源拒絕與跨頁撤權。重送只核對來源，首度轉正才允許建立和繫結。
