# 應用共用外框

## 目錄樹

```text
layouts/
├── document/
├── project/
├── repository/
├── tools/
└── mini-app/
```

| 共用範圍   | 職責與公開入口                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Document   | [DocumentLayout](document/document-layout.tsx) 組合 HTML、Head、內容與 Scripts 插槽。開發工具僅在文件殼層啟用時延遲載入。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Mini App   | [MiniAppEntry](mini-app/mini-app-entry.tsx) 組合 IAM 登入邊界及輕量入口提示，由 Route 完成目的地分流後才掛載已登入的 Shell。Shell 在帳戶識別變更時重新掛載，保有各帳戶的 Query Client；業務 Live Collection 由實際 Feature 觀察者取得與釋放。[MiniAppLayout](mini-app/mini-app-layout.tsx) 提供共用頁首、桌面側欄、行動抽屜與內容插槽。[ActivityLayout](mini-app/activity-layout.tsx) 提供 Home 與 Feed 共用的右側已確認事項時間軸，行動版置於主內容之後；只由這兩個頁面啟動。全域入口的資料來源與行為見[全域資源檢視](../../../docs/design/global-resource-views.md#全域入口)。[MiniAppContext](mini-app/mini-app-context.ts) 向子頁公開目前帳戶與工作階段資料。 |
| Repository | [RepositoryLayout](repository/repository-layout.tsx) 組合資源標頭、主次導航與子頁插槽。[RepositorySectionLayout](repository/section-layout.tsx) 提供 Issues 與 Actions 共用的子區段外框。[Repository Context](repository/repository-context.ts) 提供子頁所需的資源資料。                                                                                                                                                                                                                                                                                                                                                                                          |
| Project    | [ProjectLayout](project/project-layout.tsx) 組合專案標頭、導航與子頁插槽。[Project Context](project/project-context.ts) 提供子頁所需的專案資料。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Tools      | [ToolsLayout](tools/tools-layout.tsx) 組合返回連結與共用內容區。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

依共用外框的責任分組，各組以具名 `*-layout.tsx`、`*-entry.tsx` 或 `*-context.ts` 供外部使用。殼層實作、選單、導航、開發工具與範圍內 CSS 留在其所有者目錄。全域變數與主題歸 [Styles](../README.md)。路由解析選取狀態並傳入具型別的連結和內容插槽，Feature 提供身份、權限資料、查詢及互動。 [路由分工](../../routes/README.md) · [UI 基礎元件](../../shadcn/README.md)

共用外框控制內容邊距、標題尺度與頁首起點。各頁面決定表單、地圖、清單或視圖的寬度。內容需要限寬或捲動時，將規則放在對應區塊，頁首和頁籤維持共同的左邊緣。 [UI 架構驗收](../../../docs/development/ui-architecture-verification.md)

頁籤與子頁篩選列位於內容上方。檔案與合約詳情從返回連結回到各自的清單。

## 驗收

從至少一個父頁與其子頁檢查目前導覽位置、內容 Outlet 與返回路徑。驗證桌面側欄和行動版抽屜的顯示、開關及焦點。跨身分範圍的變更另驗證切換帳戶後的可見導覽及內容。
