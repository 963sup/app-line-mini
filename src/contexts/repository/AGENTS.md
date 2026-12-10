# Repository 開發指引

- 變更任何庫內資源時，測試實際 Owner、當前讀權、封存及移轉後重讀；庫內編號須在正確命名空間解析。
- 新增跨域反應沿用來源事件及消費交易，驗證業務提交與待送工作原子、同事件重送不重複生效。
- 關係圖的命令與 Port 歸 issue-relation-graph；單筆 Issue 狀態歸 issue。變更跨庫端點時沿用現行具名方向、授權與圖版本。 [模型](model.md) · [Port](ports.md)
