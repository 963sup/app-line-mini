# IAM 開發指引

- **MUST** 分別判定進入 Owner 名稱空間與操作個別資源的資格；沿用 IAM 的名冊與有效 Owner 評估，資源角色依來源事實推導。
- **MUST NOT** 將 Summary Grant 用於摘要以外的權限。
- **MUST** 修改授權來源時分別測有效成員、直接角色、僅摘要讀者及已撤權者，使用來源當前世代。
- **MUST** 邀請接受與授權寫入使用同一交易；重新發送後，以舊 attempt 驗證無法接受新邀請。
- **MUST** 團隊資格轉移使用同一 Account 版本中的名冊及 Team；新增授權政策沿用來源快照，命令仍經 Account 的版本條件儲存。[模型](model.md) · [Port](ports.md)
