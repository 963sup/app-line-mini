# Intangible · AI 群組助理

無形資源在此指受授權與額度限制的 AI 處理能力。現有用例是管理組織儲存庫的 LINE 群組助理。

- [Conversation](../../../../communication/channel/domain/conversation/README.md) 持有收集政策、訊息證據、問答及候選。Intangible 持有推論額度。向量索引由持久化 Adapter 管理。授權期滿或綁定版本不符時停止使用。
- 已確認事項與日期保留來源版本。摘要依訂閱與目前資格派送。
- Repository 提供未封存的組織儲存庫與管理資格，Channel 提供現行群組綁定。Information 提供固定檔案版次。採納結果由目的用例裁決。

沿用原有操作識別、Firestore 路徑、交易與 LINE 投遞。模型呼叫在交易外執行，寫回前重新驗證來源。詳見[來源協作規則](../../../../collaboration/repository/CONTEXT.md#群聊與證據)。
