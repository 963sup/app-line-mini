# LINE Rich Menu

- **MUST** 此能力擁有 LINE 選單定義、shadcn/ui 編輯器、圖像渲染、JSON 序列化與發布。UI 公開入口為 `ui/index.ts`，編輯器與無頭渲染共用 Tile Artwork、版型、Lucide 圖示及 Action 契約。
- **MUST** 由路由組裝頁面與導航。發布與憑證留在伺服器執行邊界，並於圖像上傳成功後才切換預設選單。
- **MUST** 維運 CLI 只接功能目錄與公開管理入口。測試選單可手動建立及啟用；正式流程由版本化 JSON 驅動，Satori 與 Resvg 生成 SVG、PNG 與 LINE JSON，再由發布入口依指紋與投遞結果切換。
- **MUST** TanStack Router 負責 Web 導航，Start 僅接入圖片匯出。發布產物可直接在 Node 生成，PNG 尺寸與 LINE 熱區共用版型。切換選單的 Alias 必須先通過格式驗證。
- **MUST** LINE 聊天室原生選單由共用版型產生收合頁、展開頁、PNG 及切換 Alias。骨架只提供選單切換及 MINI App 入口，業務動作由實際用例後續配置。
- **MUST** 原生發布先驗證全部契約，完成圖片上傳後才寫 Alias 與預設選單。相同圖片與定義重送時沿用既有選單。
- **MUST** `work` 的 Rich Menu 變更由 GitHub Actions 驗收後發布原生選單。production 環境提供 `VITE_LIFF_ID` 變數與 `LINE_CHANNEL_ACCESS_TOKEN` 密鑰。新版預設選單與 Alias 均確認後，清理原生發布器建立的舊選單及 production 變數 `LINE_LEGACY_RICH_MENU_IDS` 明確指定的舊選單。變數接受逗號或空白分隔的 LINE Rich Menu ID。保留現行預設及任何 Alias 指向的選單。
