# Interaction 開發指引

- 改動綁定或渠道交互時分別核對 Bot、群組、資源世代與操作者，並以先離群、後重送的順序驗證。
- 出勤由 Repository 作最終判定。群聊收集、審核、工具和摘要由 Conversation 依實際來源權限處理。[模型](model.md) · [Port](ports.md) · [Conversation](../conversation/CONTEXT.md)

- 共用綁定查核使用 Owner、歸屬世代、啟用與在席。Conversation 裁定收集範圍，Notification 裁定事件派送。

- 新增可綁定種類時沿用設定交易、操作契約與 UI。能力須有來源 Operation 才能列入矩陣。
