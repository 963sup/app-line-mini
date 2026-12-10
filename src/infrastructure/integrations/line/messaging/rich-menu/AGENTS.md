# LINE Rich Menu

- **Responsibility**　提供 LINE Rich Menu 定義、圖像與發布能力。
- **Ownership**　格線、Artwork、序列化、無頭渲染及選單發布。
- **Boundary**　編輯器與表單歸 App Features，本層提供可共用的圖像及平台協定。
- **Dependencies**　LINE Messaging Client、Action 契約、React 圖像描述及伺服器渲染套件。
- **Public API**　`grid.ts`、`artwork.ts`、`native-menu.ts` 的共享匯出及具名 `.server.ts` 管理、渲染、發布入口。
- **Placement**　共用 Artwork 在本層，互動編輯器在 `src/app/features/rich-menu`。
- **Naming**　使用 Rich Menu、Alias、Tile 與發布指紋語意。
- **Runtime**　定義與 Artwork 可共享，圖片渲染及 Messaging API 管理在伺服器。
- **Verification**　根目錄執行 `pnpm verify:rich-menu`，正式發布另依工作流程回讀 LINE 狀態。

- **MUST** [編輯器](../../../../../app/features/rich-menu/index.ts)與無頭渲染共用本層 Artwork、版型、Lucide 圖示及 Action 契約。互動表單依 App Features 規則組合 shadcn 元件。
- **MUST** 維運 CLI 經公開管理入口操作 Messaging API。正式選單的 SVG、PNG 與 LINE JSON 由版本化定義生成，PNG 尺寸與 LINE 熱區共用版型。選單切換前驗證 Alias 格式。
- **MUST** LINE 聊天室原生選單由共用版型產生收合頁、展開頁、PNG 及切換 Alias。骨架只提供選單切換及 MINI App 入口，業務動作由實際用例後續配置。
- **MUST** 原生發布先驗證全部契約，完成圖片上傳後才寫 Alias 與預設選單。切換預設選單前，從 LINE 讀回每個目標 Alias 並核對選單 ID。相同圖片與定義重送時沿用既有選單。
- **MUST** `work` 的 Rich Menu 變更由 GitHub Actions 驗收後發布原生選單。發布須取得有效 LIFF ID 與 production 的 `LINE_CHANNEL_ACCESS_TOKEN` 密鑰。
- **MUST** LINE API 確認新版預設選單與 Alias 後，才清理由原生發布器管理且可由名稱指紋識別的選單。依目前 Alias 引用保護選單，清理後重新查詢預設選單、Alias 與選單清單。
- **MUST NOT** 在清理時刪除新版選單或仍有其他 Alias 指向的選單。
- **MAY** 手動建立並啟用測試選單。
