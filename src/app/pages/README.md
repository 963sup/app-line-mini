# Page 開發導覽

## 路徑責任總覽

完整頁面與頁面 URL；Loader 只讀或導向，明確提交交給 Feature／Workflow。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Pages"]
    Root --> N1["account／profile／team · 帳戶頁"]
    Root --> N2["explore／global／notification · 跨資源導覽"]
    Root --> N3["project／repository／points · 資源頁"]
    Root --> N4["calendar／finance／conversation／announcement／geolocation／rich-menu · 具名功能頁"]
    Root --> N5["Layouts／Widgets／Features · 組合入口"]
```

[現行架構 · 職責與驗收矩陣](../../../docs/development/architecture.md#職責與驗收矩陣)

Feature 來源操作 → Page 組成完整具名畫面；Widget 跨域呈現 → Page 組成完整具名畫面；Workflow 多步工作 → Page 組成完整具名畫面；Page 組成完整具名畫面 → 持有頁面專用原生 Route；Page 組成完整具名畫面 （或）→ 接收具型別定位、導航回呼與必要插槽。

| 目錄                                               | 畫面範圍                      |
| -------------------------------------------------- | ----------------------------- |
| [account](account/)、[profile](profile/)           | 帳戶、治理、個人資料          |
| [repository](repository/)、[project](project/)     | 儲存庫與專案畫面              |
| [team](team/)                                      | 組織下的團隊、設定與公開網址  |
| [explore](explore/)、[notification](notification/) | 搜尋探索與通知                |
| [points](points/)                                  | 積分頁面                      |
| [global](global/)                                  | 首頁、Dashboard、Feed、Browse |
| [calendar](calendar/)、[finance](finance/)、[conversation](conversation/)、[announcement](announcement/)、[geolocation](geolocation/)、[rich-menu](rich-menu/) | 具名功能頁 |

公開畫面入口為具名 `*-page.tsx` 或現行 `*-overview.tsx`。Page 可保存僅屬該畫面的顯示狀態；URL 與導航由具名 Page 的原生 Route 管理，共用父 Route 歸 Layout。共用互動放回 [Feature](../features/README.md)，不在 Page 新增資料讀寫路徑。

各功能以具名路由直接開啟，不保留已淘汰的泛用目錄或相容導向。[儲存庫位置](repository/location-route.tsx)承接氣象與跨庫測距。模板、裝置定位、文件辨識與其他功能由各自頁面執行，檔案操作沿用儲存庫權限。[檔案版次驗收](../../../tests/browser/repository-file-versions.spec.ts) · [外部工具驗收](../../../tests/browser/external-tools.spec.ts)

[App 職責矩陣](../README.md#職責矩陣) · `AGENTS.md`

## 公開網址與資源分組

參照 GitHub REST 的 [Repositories](https://docs.github.com/en/rest/repos/repos) 與 [Teams](https://docs.github.com/en/rest/teams/teams) 分組，保留專案單數目錄及既有平台網址。Repository 由擁有者限定，Team 由所屬企業或組織限定。兩者共用 [Account 名稱解析](account/slug-navigation.tsx)。[公開網址](account/public-address-navigation.tsx) 由已提交的名稱建立具型別的站內連結，LINE 分享只使用該路由的路徑。已登入的 Repository 與 Team 清單、帳戶及 Repository 搜尋結果依[批次查詢](../features/account/address-links/index.ts)更新連結。載入中、未命名或查詢失敗時，原有穩定 ID 連結仍可操作。

[Repository 子資源](repository/repository-item-slug-route.tsx) 沿用同一筆名稱查詢，公開路徑為 `/:username/:slug/issues/:number`、`/:username/:slug/discussions/:number` 和 `/:username/:slug/pull/:number`（舊 `pulls` 仍可解析）。編號須為無前導零的正安全整數。舊名稱解析至目前名稱後，站內以穩定 ID 開啟原詳情頁或展開指定的合併請求。只保留種類和編號，重新載入時重驗名稱與存取權。未命名的連結沿用原 ID 路徑。

[Repository 導航](../layouts/repository/repository-path.ts)以 `/:username/:slug` 開啟檔案首頁。分支、提交與其他頁籤接在名稱後，例如 `/alice/demo/branches?branch=draft`、`/alice/demo/issues?view=created`。內部路由沿用穩定 ID，僅在同一擁有者與 Repository 的名稱已確認時顯示公開網址。各頁僅帶入自身支援的查詢欄位，檔案詳情可保留版本雜湊。重載時重新解析名稱，存取權仍由原頁面與服務檢查。當 Repository 的 Slug 為 `teams`，三段式路徑 `/:username/teams/:slug` 由 Team 使用。Repository 頁籤與舊名稱轉址改用穩定 ID，首頁與四段式詳情仍使用公開網址。

[儲存庫安全](repository/security-route.tsx)使用 `/security` 顯示總覽，`panel` 可選 `findings`、`policy` 或 `advisories`。安全政策與洞察的社群規範共用預設分支文件判定，沿用當前使用者的版本讀取權限。未串接的通報、公告及掃描服務不顯示偵測數量或啟用狀態。

跨庫來源以目標的擁有者與穩定 ID 查詢名稱，沿用同一批次讀取及頁籤規則。通知與動態牆使用相同的 Account 名稱來源。從議題、討論或指定的合併請求[透過 LINE 分享](repository/repository-item-navigation.tsx)時，只使用目前已確認的公開名稱、種類和編號。未命名時保留站內 ID 導航，隱藏公開分享入口。群組推播沒有個別登入者的可見性資訊，仍使用穩定 ID。
