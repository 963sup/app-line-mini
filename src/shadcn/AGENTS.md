# shadcn

- **Responsibility**　提供無業務語意的 UI 原語。
- **Ownership**　元件、hooks 與 registry 支援。
- **Boundary**　通用 UI 原語依 registry 公開介面使用，業務互動位於 App Features。
- **Dependencies**　依賴基礎 UI、React 及 shadcn 同層。
- **Public API**　依 registry 路徑公開具名 UI 元件、通用 Hook 和工具。
- **Placement**　通用互動及焦點行為。
- **Naming**　使用 registry 與元件命名。
- **Runtime**　Shared React。
- **Verification**　依 [shadcn 指南](../../docs/development/shadcn.md)核對 registry 來源，驗證鍵盤、焦點與可存取名稱。

本層提供共用 UI 基礎。目錄、registry 與驗收見 [README](README.md)。

- **MUST** 使用 `components.json` 指定的官方 Base UI registry 樣式（`base-nova`）。元件、Hooks 與共用工具沿用 registry 的檔名和具名匯出。
- **MUST** 新增 registry 構件前依 [shadcn 指南](../../docs/development/shadcn.md) 使用 MCP 查證及預覽 CLI 的檔案與依賴變更。新增、移除或重新命名 UI 元件後，須同步更新 [README 檔案樹](README.md)。
- **MUST** 客製樣式、狀態或行為由使用方透過公開介面組合。
- **MUST** 依 `components.json` 的 aliases 放置 registry 產物。共用主題與 CSS 變數維護於 `app/styles/globals.css`。
- **MUST** 採用或更新 registry 構件時核對影響範圍，並驗證受影響畫面的鍵盤操作、焦點、響應式樣式與既有行為。
- **MUST NOT** 直接修改 registry 的官方元件、Hooks 或工具原始碼。整批格式化、自動修正與 CLI 安裝同樣遵守此限制。
- **MUST NOT** 混用 Radix 版 registry 元件，或將官方文件的組合範例當成 registry 元件加入 `components/ui/`。
- **MUST NOT** 在本層引入路由、領域資料、權限或平台服務。跨頁外框由 Layout 管理，業務互動由 App Features 管理，業務政策由來源 Context 判定。

- **MUST** 新增通用互動時沿用 registry 提供的互動契約與組合粒度。公開介面用通用的視覺狀態、可存取名稱和事件表達。
- **MUST** 新增或替換 registry 構件時查 [README](README.md) 與 components.json，依 [shadcn 指南](../../docs/development/shadcn.md) 使用 MCP 查證；其他變更只讀相關章節。
