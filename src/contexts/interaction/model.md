# Interaction 領域模型

## 綁定與交互

[Group Binding](domain/binding/group-binding.ts)記錄渠道群組、資源定位、歸屬世代、能力起點及修訂。[能力表](domain/capability/capabilities.ts)列出各種資源可啟用的動作。[打卡意圖](domain/interaction/interaction-intent.ts)帶能力、動作與可選目標；[交互紀錄](domain/interaction/line-group-interaction.ts)保存已解析的資源、操作者及結果。ResourceScope 只表達資源種類與 ID。來源資格、在席、事件時間與能力窗口決定可用目標。已驗簽的群組事件按 destination 與 event ID 辨認同次交互，重送沿用已記錄的結果。工作打卡需由 Repository 判定場次與位置。[能力判定](domain/capability/active-line-capability.ts) · [交互分派](application/commands/interaction/dispatch-line-group.ts)

## 群組與政策作用域

[綁定查核](application/queries/binding/find-present-group-binding.ts)回傳當前在席的啟用綁定。綁定保存的 Owner 與歸屬世代使用同一比對規則；政策授權、來源和候選版次由 [Conversation 模型](../conversation/model.md)裁定。

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

配對包含完整 Scope、Owner 與資源世代；相同群組可出現在多個配對。 [群組綁定設計](../../../docs/design/line-group-interaction.md)
