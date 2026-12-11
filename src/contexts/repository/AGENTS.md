# Repository 開發指引

- **MUST** 變更任何庫內資源時測試實際 Owner、當前讀權、封存及移轉後重讀，庫內編號在正確命名空間解析。
- **MUST** 新增跨域反應沿用來源事件及消費交易，驗證業務提交與待送工作原子、同事件重送不重複生效。
- **MUST** 關係圖的命令與 Port 由 issue-relation-graph 持有，單筆 Issue 狀態由 issue 持有；變更跨庫端點時沿用現行具名方向、授權與圖版本。[模型](model.md) · [Port](ports.md)
- **MUST** 目的 Issue 與庫內編號經 Repository 既有建立交易分配，跨域用例各自判斷資格與提交結果。
- **MUST NOT** 複製來源寫入或權限評估。
- **MUST** Issue 持有證據關係，檔案、固定版次及檔案存在性由 Content 的具名入口提供。
