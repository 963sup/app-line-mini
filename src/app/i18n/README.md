# 語言呈現（i18n）

## 路徑責任總覽

依實際選定 Locale 呈現；生成檔不手改。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["i18n"]
    Root --> N1["locale.ts · 裝置／Account／LINE Locale"]
    Root --> N2["formatting.ts · 日期、時間、數值與幣別"]
    Root --> N3["generated/ · 編譯翻譯產物"]
```

[現行架構 · 職責與驗收矩陣](../../../docs/development/architecture.md#職責與驗收矩陣)

- messages/{locale}.json → Paraglide JS；project.inlang 設定 → Paraglide JS；Paraglide JS → Vite 產生執行碼。
- Paraglide JS → pnpm i18n:compile 獨立產生型別；Vite 產生執行碼 → 產物不提交；pnpm i18n:compile 獨立產生型別 → 產物不提交。

套件與插件由 pnpm 鎖檔固定，編譯時不從 CDN 執行未固定程式。

- 語系：`zh-TW`（繁體中文介面；技術識別與使用者命名保留原值）、`en`。未登入使用 Cookie → 瀏覽器偏好 → 預設；本人驗證後已保存的 Account 偏好優先於裝置。若帳戶未設定，LINE SDK 已完成實際登入後且無手動選擇，採受支援的 LINE 語言提示。已存在 Firebase Session 的流程不為取得語言而額外啟動 LIFF；有明確 LINE 入口或回呼參數時，仍須先完成 LIFF 初始化。
- 手動選擇透過帳戶選單，維持 URL 與 Query 不變並重新載入；先透過本人 Account 操作保存至既有 Firestore users 文件，再更新 Cookie；登入／焦點重讀 Session 同步跨裝置。未設定者不回填；不使用 Redis。
- Server Entry 使用 Paraglide Middleware 保持請求語言隔離；SPA 靜態外框於 hydration 後同步 HTML lang。Firebase Auth 於既有登入流程設定 languageCode。
- 呈現層涵蓋 Mini App、Repository、Issue、Project、Finance、Points、Content、通知等主要功能的靜態文案、欄位標籤與部分動態狀態。新增文案使用型別化訊息鍵，保留既有狀態碼、操作 ID、資源名稱及使用者內容。
- `formatting.ts` 使用原生 Intl，於呈現時解析語系，保留原本日期邊界、時區、幣別及金額單位。`failureText` 僅翻譯已知公開操作狀態，保留原始代碼；其他錯誤保留原診斷。
- 直接 JSX 中文文案、常用表單驗證及導覽標籤已接入。純測試檢查直寫的中文 JSX 文案、顯示屬性及 Valibot 訊息；未檢查所有間接字串、英文產品術語、使用者內容、外部服務文案及內部診斷。
- LINE 私訊摘要及每日摘要使用同一組 JSON 資源、顯式收件者語系；每日派送入列時保存語系，手動摘要首次指紋固定後重送沿用原語系。舊工作缺少欄位時保留原 zh-TW。群組 Issue 關閉推播採雙語標題；其他群組指令、Bot 回覆與 Rich Menu 固有中文資產不宣稱已國際化。真機驗收仍需 LINE 開發環境。
- 驗收：`pnpm check:architecture`、`pnpm typecheck`、`pnpm build`、`pnpm check:bundle`；語言切換、重載及 URL 保留由瀏覽器案例驗證。

- 主側欄、Finance 展開項目、帳戶選單、Breadcrumb、Repository／Project／Organization 次級導覽使用同一組型別化訊息。所有路由 key、合併 key 與啟用判斷使用固定識別；不可比較翻譯後文字決定路由。shadcn 原始元件保留通用預設，Mini App 明確傳入在地化無障礙名稱。雙語瀏覽器驗收要求整組選單文字，不只是切換 HTML lang。
