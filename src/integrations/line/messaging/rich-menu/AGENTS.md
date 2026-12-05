# LINE Rich Menu

- **MUST** 此能力擁有 LINE 選單定義、shadcn/ui 編輯器、圖像渲染、JSON 序列化與發布。UI 公開入口為 `ui/index.ts`，Playwright 透過同一個編輯器輸出發布產物。
- **MUST** 由路由組裝頁面與導航。發布與憑證留在伺服器執行邊界，並於圖像上傳成功後才切換預設選單。
- **MUST** 維運 CLI 只接功能目錄與公開管理入口。測試選單可手動建立及啟用；正式流程由版本化 JSON 驅動，同一編輯器生成 PNG 與 LINE JSON，再由發布入口依指紋與投遞結果切換。
