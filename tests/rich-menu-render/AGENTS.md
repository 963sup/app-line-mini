# Rich Menu 渲染驗收

- **MUST** 由版本化選單設定及來源渲染契約取得預期結果，經正式瀏覽器匯出與 CLI 渲染比對 JSON、PNG 及熱區語意。
- **MUST** 依適用選單定義驗證圖片尺寸、檔案大小限制、頁籤與動作對應；不得以截圖外觀取代可機械判定的輸出斷言。
- **MUST** 將 CLI 對照產物放在案例持有的輸出目錄，驗收結束後清理。
- **MUST NOT** 將本機渲染成功視為 LINE Channel 發布或真機切換成功。[LINE 指南](../../docs/development/line.md)
