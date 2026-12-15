# Conversation Feature

[現行架構 · 職責與驗收矩陣](../../../../docs/development/architecture.md#職責與驗收矩陣)

公開入口提供 `ConversationReviews`、`ConversationTools`、`ChatImport` 與 `conversationToolsKey`。通知頁載入人工審核，工具頁呈現可讀已確認事項及摘要訂閱；Home／Feed 的共用唯讀時間軸沿用同一來源查詢，不啟動工具寫入表單，[匯入頁](conversation/chat-import.tsx)在使用者裝置內解析 LINE TXT，並提供所有訊息的篩選與虛擬捲動預覽。跨 Feature 的收據選取與重讀透過 Tools Workflow 的插槽和回呼接線。設定頁的群組綁定使用 Interaction Feature。[公開入口](index.ts) · [Tools Workflow](../../workflows/tools/tools-workspace.tsx) · [Content 章程](../../../contexts/content/CONTEXT.md)
