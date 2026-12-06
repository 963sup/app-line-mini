# LINE Rich Menu

- **MUST** 此能力擁有 LINE 選單定義、shadcn/ui 編輯器、圖像渲染、JSON 序列化與發布。UI 公開入口為 `ui/index.ts`，編輯器與無頭渲染共用 Tile Artwork、版型、Lucide 圖示及 Action 契約。
- **MUST** 由路由組裝頁面與導航。發布與憑證留在伺服器執行邊界，並於圖像上傳成功後才切換預設選單。
- **MUST** 維運 CLI 只接功能目錄與公開管理入口。測試選單可手動建立及啟用；正式流程由版本化 JSON 驅動，Satori 與 Resvg 生成 SVG、PNG 與 LINE JSON，再由發布入口依指紋與投遞結果切換。
- **MUST** TanStack Router 負責 Web 導航，Start 僅接入圖片匯出。發布產物可直接在 Node 生成，PNG 尺寸與 LINE 熱區共用版型。切換選單的 Alias 必須先通過格式驗證。
