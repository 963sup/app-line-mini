# Conversation Feature

[現行架構 · 職責與驗收矩陣](../../../../docs/development/architecture.md#職責與驗收矩陣)

通知頁 → ConversationReviews 人工審核；工具頁 → ConversationTools 可讀已確認事項與摘要訂閱；ConversationTools 可讀已確認事項與摘要訂閱 → 純查詢鍵 conversationToolsKey；Home 與 Feed 唯讀時間軸 （共用來源，不啟動工具寫入表單）→ 純查詢鍵 conversationToolsKey；ChatImport → 裝置內解析 LINE TXT，全部訊息可篩選及虛擬捲動預覽。

跨 Feature 收據選取與重讀經 Tools Workflow 插槽及回呼接線。設定頁的群組綁定使用 Interaction Feature。

[純查詢鍵](query-keys.ts) · [匯入頁](conversation/chat-import.tsx) · [公開入口](index.ts) · [已確認工作 Workflow](../../workflows/conversation/confirmed-work-workspace.tsx) · [Content 章程](../../../contexts/repository/CONTEXT.md)
