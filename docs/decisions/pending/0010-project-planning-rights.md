# 0010 專案角色可改哪些規劃資料與來源狀態？

**現行做法**　Project 擁有收錄、草稿與視圖；正式 Issue 及其授權由 Repository 維護。

**待決事項**　逐專案角色、欄位與值由誰維護？若要同步 Issue，哪些動作需要兩端資格，來源拒絕時專案應呈現什麼？

**定案依據**　請專案管理者與來源庫管理者列出可編輯專案卻無法寫入 Issue 的案例，核對欄位與來源狀態的預期結果。

## 裁決案例：專案可以編輯，來源 Issue 只能讀取

同一位成員要更新專案內的規劃欄位，並把已收錄的 Issue 改為關閉。請分別列出兩個動作寫入哪個 Context、需要哪一端授權，以及來源拒絕後兩邊各自顯示的狀態。這個例子應能判定單改規劃欄位與要求同步來源的差別。

## 足以定案的技術部分

規劃 Action 作用於 Project 的 Field、Item、View 或 Draft，按該 Project 的權限判定。來源 Action 作用於 Repository Issue，按該 Repository 的權限與業務政策判定。轉正同時要求 Project 管理資格與目的 Repository 的 Issue 建立資格；同一交易建立 Issue 並繫結原 Item。解除收錄只修改 Project。讀取時重新檢查來源 Issue，無權則從明細、計數及圖表排除。

採 GitHub Projects 的 Read、Write、Admin 當逐專案協作者的設計基準。個別 Project Grant 增加的受眾與可寫範圍仍待具名旅程確認，沿用 IAM 判定及來源各自的角色事實。[GitHub Projects 存取](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects) · [正式轉正接線](../../../src/bootstrap/operations/project/project-item/convert-draft-issue.server.ts)

[來源章程](../../../src/contexts/project/CONTEXT.md) · [操作與驗收](../../../src/contexts/project/ports.md) · [決策索引](../README.md)
