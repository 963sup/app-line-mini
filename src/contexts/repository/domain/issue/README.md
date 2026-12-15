# Issue 領域契約

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

- Issue 隸屬於唯一的來源 Repository，穩定 ID 用於跨資源關聯，顯示編號在 Repository 範圍內解讀。Issue 自己管理內容、指派、執行、驗證、關閉及重開。
- [Issue 關係圖](../issue-relation-graph/relations.ts)管理端點間的邊。Sub-issue 以 Issue 到 Issue 的拆解關係表達，子項最多一個直接父項。拒絕自連與循環。重掛父項時，父項唯一和圖無環的檢查須與寫入處於同一一致性邊界，涵蓋並行提交。
- 明確區分拆解與有方向的阻擋依賴。證據引用限定同庫。建立或附加跨庫 Sub-issue 時兩庫至少 Triage，新建時另需目的庫開 Issue 權限。以跨庫全圖驗證唯一父項、無環、每父項 100 直接子項及最多 8 層巢狀。阻擋可跨庫，驗證命令端 Triage 與對端讀取。依賴同向配對唯一，拒絕自連及循環。兩端可見性各自判斷。
- 支援獨立開立 Issue 或引用同庫檔案版本。文件區塊可透過 ResourceRef 引用 Issue，引用不變更工作狀態。
- [跨庫後續工作](../../model.md#跨庫後續工作)從已關閉的來源 Issue 明示建立同 Owner 另一庫的 Issue，保留原 Issue，且不建立父子或阻擋關係。以[成功收據](follow-up.ts)辨識重送。
- 解除拆解或依賴時保留兩端 Issue。關閉父項只變更父項。Issue 關閉須區分 Done、Not planned 與 Duplicate。Project 的欄位同步仍屬目標；同 Owner Project 日後若啟用 Issue 狀態同步且選項符合[專案項目契約](../../../project/domain/project-item/README.md)，經來源用例更新 Issue。上述操作都保留既有履約驗收。
- 移轉採獨立命令。目標模型限開啟中、同一 Owner，兩庫都須通過移轉授權，且私有來源不得移入公開庫。維持穩定 Issue ID，目的庫核發顯示編號。庫內有效關係若因移轉失效，須先處理再提交。來源重新授權，歷史驗收維持原證據。

## 驗收

- 驗收涵蓋跨庫掛接、解除關係、循環及並行重掛。兩筆競爭寫入不得為同一子項建立兩個父項或形成循環。

[對應驗收](../../tests/application/issue/manage-issue.test.ts) · [對應驗收](../../tests/integration/issue/manage-issue-relations.test.ts)
