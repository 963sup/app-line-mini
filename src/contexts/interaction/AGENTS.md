# Interaction 開發指引

- **MUST** 改動綁定或渠道交互時分別核對 Bot、群組、資源世代與操作者，以先離群、後重送的順序驗證。
- **MUST** 出勤由 Repository 最終判定；群聊收集、審核、工具及摘要由 Conversation 依實際來源權限處理。[模型](model.md) · [Port](ports.md) · [Conversation](../conversation/CONTEXT.md)
- **MUST** 共用綁定查核使用 Owner、歸屬世代、啟用及在席；Conversation 裁定收集範圍，Notification 裁定事件派送。
- **MUST** 新增可綁定種類時沿用設定交易、操作契約與 UI。
- **MUST NOT** 將沒有來源 Operation 的能力列入矩陣。
