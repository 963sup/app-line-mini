# Interaction Feature

公開入口 [index.ts](index.ts) 延遲載入「LINE 群組整合」。功能包含查詢、綁定、停用及解除綁定，並呈現伺服器允許的能力。頁面傳入已選資源與目前 subject，從同一 HTTP 設定入口提交。

同一公開入口也匯出 `ConversationReviews` 供通知頁把關、`ConversationTools` 供側邊工具讀取已確認事項，以及 `ChatImport` 供使用者在裝置內預覽 LINE 聊天匯出檔。[交談操作](../../../../docs/development/line-conversation.md)

繼承[Feature 規則](../AGENTS.md)。頁面位置、表單操作、設定契約、失敗案例及驗收見[群組能力接入](../../../../docs/development/line-group-integration.md)。新增資源頁的入口時，重用公開 Feature 與同一資源契約。
