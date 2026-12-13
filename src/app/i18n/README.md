# 語言呈現（i18n）

以 Paraglide JS 編譯 `messages/{locale}.json`，設定在 `project.inlang/`。Vite 產生執行碼，`pnpm i18n:compile` 可獨立產生型別；產物不提交。套件與插件都由 pnpm 鎖檔固定，不在編譯時從 CDN 執行未固定程式。

- 語系：`zh-TW`（原介面與既有英文產品術語）、`en`。Cookie → 瀏覽器偏好 → 預設；LINE SDK 已完成實際登入後，在沒有手動選擇時採受支援的 LINE 語言提示。已存在 Firebase Session 的流程不為取得語言而額外啟動 LIFF。
- 手動選擇透過帳戶選單，維持 URL 與 Query 不變並重新載入；選擇為裝置／瀏覽器偏好，不在 Firestore 或 Redis 新增業務資料。
- Server Entry 使用 Paraglide Middleware 保持請求語言隔離；SPA 靜態外框於 hydration 後同步 HTML lang。Firebase Auth 於既有登入流程設定 languageCode。
- 呈現層涵蓋 workspace、Repository、Issue、Project、Finance、Points、Contract、Content、通知等主要功能的靜態文案、欄位標籤與部分動態狀態。新增文案使用型別化訊息鍵，保留既有狀態碼、操作 ID、資源名稱及使用者內容。
- `formatting.ts` 使用原生 Intl，於呈現時解析語系，保留原本日期邊界、時區、幣別及金額單位。`failureText` 僅翻譯已知公開操作狀態，保留原始代碼；其他錯誤保留原診斷。
- 尚有 Playground／工具目錄、部分複合文案與驗證錯誤待補齊；LINE Messaging API 推播文案、帳戶跨裝置偏好及 LINE 真機驗收另屬未完成範圍。
- 驗收：`pnpm check:architecture`、`pnpm typecheck`、`pnpm build`、`pnpm check:bundle`；語言切換、重載及 URL 保留由瀏覽器案例驗證。
