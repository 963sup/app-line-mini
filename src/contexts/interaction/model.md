# Interaction 領域模型

## 綁定與交互

[Group Binding](domain/binding/group-binding.ts)記錄渠道群組、資源定位、歸屬世代、能力起點及修訂。[能力表](domain/capability/capabilities.ts)列出各種資源可啟用的動作。[打卡意圖](domain/interaction/interaction-intent.ts)帶能力、動作與可選目標；[交互紀錄](domain/interaction/line-group-interaction.ts)保存已解析的資源、操作者及結果。ResourceScope 只表達資源種類與 ID。來源資格、在席、事件時間與能力窗口決定可用目標。已驗簽的群組事件按 destination 與 event ID 辨認同次交互，重送沿用已記錄的結果。工作打卡需由 Repository 判定場次與位置。[能力判定](domain/capability/active-line-capability.ts) · [交互分派](application/commands/interaction/dispatch-line-group.ts)

## 交談、證據與後續效果

[Conversation](domain/conversation/conversation.ts)是有界的群組政策快照。政策世代是所有來源及候選的共同一致性邊界，訊息與候選各自有穩定 ID，引用須指回當代有效來源。文字與附件授權分開；下載及推論在交易外。回寫核對版本、收回與政策。明確標記的[工具事項](domain/conversation/conversation-item.ts)與模型提出的[候選](domain/conversation/candidate.ts)各自解析。人工決定保護候選版本，Tools 從各筆已確認且證據仍有效的項目推導；無關新訊息不應遮蔽其他項目。[候選轉移](domain/conversation/review-candidates.ts) · [事項投影](domain/conversation/confirmed-tools.ts)

訂閱、下次 UTC 時間槽與版本屬於政策世代。相同設定可辨認上一次版本的重送；收回、撤權、取消與租約過期都可能在派送前發生。私訊已被供應商接受時不能追回。派送的技術狀態與候選確認各有不同提交點。[訂閱決定](domain/conversation/digest-subscription.ts) · [排程用例](application/commands/conversation/scheduled-digest.ts) · [交易、TTL 及重送](../../../docs/design/line-conversation-architecture.md)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)
