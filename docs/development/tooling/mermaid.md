# Mermaid 圖表權威

## 目錄級總覽

清冊指定的程式路徑各以自己的 README.md 中固定的 diagram-overview 錨點維護一張責任總覽圖。父、子路徑分別擁有圖源，父入口連到子入口，不重畫子圖。指定範圍的其他 Markdown 只保留必要責任、業務規則、候選限制、具名契約、來源與驗收；同目錄的架構、規格、計畫及待核對合併到 README，保留獨立 CONTEXT.md、language.md、model.md、ports.md、AGENTS.md、專用設計與機械清冊。不得以圖表、目錄或精簡文件改寫業務規則或授權。

實際指定路徑由 scripts/verify/diagram-catalog.ts 的 overviewDirectories 設定決定；圖源是 GitHub Markdown，不把同一份 Mermaid 複製到外部編輯帳戶或其他文件。其餘範圍的現行全庫依賴圖、工具與設計參考圖依既有來源文件維護，不將候選設計視為已實作。

## 驗收

內嵌 Mermaid 圖以文件路徑與前置固定錨點識別；獨立 .mmd 以檔案路徑識別，必須有脈絡文件連結。PNG 與 Mermaid Chart 皆為衍生視圖。圖源變動時執行 pnpm docs:diagrams，更新 docs/design/diagrams/catalog.md（衍生索引，不手改）。pnpm check:architecture 核對每個指定目錄恰有一張圖、無其他內嵌或獨立圖源，以及全庫錨點、重複圖源、孤立 .mmd 和清冊漂移。現有靜態依賴圖仍與實際依賴逐邊比對。

Markdown AST 可證明識別與索引，不能證明 Mermaid 渲染或全部業務語意。需以來源模型、契約、TypeScript Native LSP/AST、具名驗收及適用 Oracles 核對。
