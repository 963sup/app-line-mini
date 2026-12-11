# 儲存庫 Insights UI 組裝規格

本規格涵蓋所有儲存庫共用的洞察入口，以及組織儲存庫專用的 People。Pulse 提供現有活動統計；Actions usage metrics 提供業務流程用量，Community 提供四項指標的資料狀態，Contributors 分別彙總可讀 Issue 作者及預設分支 Commit 作者；Commits、Frequency、Network、Forks 取已保存的版本事實，其餘四個入口仍提供開發中狀態。適用範圍限於儲存庫。[子頁定義](../../src/routes/_mini-app/repositories/$ownerId/$repositoryId/-insight-sections.ts) · [Pulse 元件](../../src/app/features/repository/pulse/repository-pulse.tsx)

## 導覽契約

路徑相對於目前儲存庫，表列順序即顯示順序。開啟 `/insights` 時以 replace 前往 `/pulse`，保留既有書籤與上一頁行為。

| 入口                        | 路徑                                  | 顯示                                               |
| --------------------------- | ------------------------------------- | -------------------------------------------------- |
| Pulse                       | /pulse                                | Issue 關閉活動                                     |
| Contributors                | /insights/contributors                | 分列 Issue 成果及 Commit 貢獻者                    |
| People                      | /insights/people                      | 組織儲存庫的有效角色與外部協作者                   |
| Community                   | /insights/community                   | 貢獻活動、討論頁瀏覽量、每日及首次貢獻者的資料狀態 |
| Community standards         | /insights/community-standards         | 開發中                                             |
| Traffic                     | /insights/traffic                     | 開發中                                             |
| Commits                     | /insights/commits                     | 預設分支每週提交數                                             |
| Frequency                   | /insights/frequency                   | 預設分支每週新增、修改及移除文件數                                             |
| Dependency                  | /insights/dependency                  | 開發中                                             |
| Network                     | /insights/network                     | 本庫分支 HEAD 與保留的祖先關係                                             |
| Forks                       | /insights/forks                       | 有權查閱的直接衍生庫                                             |
| Actions usage metrics       | /insights/actions-usage-metrics       | 近七天業務流程用量                                 |
| Actions performance metrics | /insights/actions-performance-metrics | 開發中                                             |

## 畫面與責任

儲存庫頁面提供標題、主頁籤及 Insights 子導覽。App 使用同一份子頁定義產生開發中入口、驗證路徑與取得標題；未知 section 回應路由的 not-found。每次只顯示選定子頁，主頁籤與子頁各標示目前位置。手機沿用共用版面，所有可用入口均可觸達，長名稱完整可讀。[共用版面規格](../archive/mini-app-layout-consistency.md)

Pulse 路由管理可分享的期間；預設近 7 天，`?days=30` 表示近 30 天，其他值回到 7 天。Repository UI 使用既有 readPulse 與依使用者、儲存庫、期間區隔的快取。顯示 UTC 日期範圍、關閉次數、不同 Issue 數、關閉原因分布及統計涵蓋限制。有事件時顯示每日次數與最近活動，無事件時顯示該期間沒有關閉紀錄。查詢中與失敗時分別呈現載入狀態與可公開的錯誤。

工作流程用量依登入者重新驗證儲存庫可讀性，計算同庫可見流程在過去 168 小時觸發的執行紀錄，每筆 Run 一次。內部 Issue 關閉訂閱不列入對使用者開放的流程。目錄為空時顯示沒有開放流程；有流程而期間無執行時顯示零筆。

Community 由 Discussions 內容上方的 Resources 連入，亦可直接開啟網址。四個指標區塊顯示目前的資料狀態，指標資料啟用後再接對應查詢與圖表。[Community 元件](../../src/app/features/repository/discussion/community-insights.tsx)

People 只在組織儲存庫提供導覽與直連。名單沿用 Repository 存取管理的有效角色、外部協作者分類與管理權限，支援依公開名稱或 UID 搜尋及外部協作者篩選。

其餘子頁共用一個路由內容元件，顯示子頁標題與「此洞察功能開發中。」。開發中頁面不發出指標查詢，也不以零值代替尚未取得的統計。某個洞察開始提供資料時，先定義它回答的問題、資料擁有者、事件來源、計量單位、時間窗口及讀取權限，再把該入口接到所屬領域的 UI。既有網址和儲存庫外框持續適用。

## 實作驗收情境

- 逐一直接開啟表列網址並重整，確認頁面標題、子導覽選取及 Insights 主頁籤一致；以鍵盤切換及瀏覽器前進、後退驗證導覽。未知 section 顯示找不到頁面。
- 驗證 /insights 轉到 Pulse，上一頁不陷入重新導向循環；以 7 天、30 天及無效期間測試頁面、連結與查詢結果。
- 在已授權儲存庫分別驗證 Pulse 載入、失敗、無活動與有活動。以同一 Issue 多筆關閉事件區分「次數」與「不同 Issue 數」。切換身份或儲存庫後不顯示前一範圍的統計；未授權者不能透過深連結讀取資料。
- 分別驗證 Community 的四個指標及資料狀態、Contributors 的作者與 Issue 數，版本化資料的提交、文件變更、祖先關係、衍生庫，以及四個開發中頁的標題與提示。開發中頁不觸發 Pulse 或未實作的統計請求，切回 Pulse 正常載入。
- 桌面與手機驗證長名稱、目前位置與鍵盤焦點。實作時執行型別、架構與路由建置檢查，以及對應的導覽瀏覽器測試和 Pulse 資料驗證。

## 業務資料啟用條件

GitHub 的入口名稱保留導覽契約。每個洞察的內容依本庫能追溯的業務事實決定。

| 入口                           | 要先核實的問題與來源                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Commits、Frequency             | 依已保存的 Data document Commit 作者、UTC 時間與 Snapshot 差異計量；不混入既有 File／Wiki 版次。               |
| Community、Community standards | 互動參與統計需要可見的議題／討論事件。作業規範檢核另需適用條件、證據與檢查時間。                                               |
| Traffic                        | 哪些資源的瀏覽可被合法記錄？定義訪次、去重、授權與開始收集日期。                                                               |
| Dependency、Network、Forks     | 業務上已有議題阻擋與拆解關係。依賴與協作網路須先明確定義節點、方向、跨庫權限。Network 與 Forks 已依資料版本譜系啟用；Dependency 仍需另行確定邊的語意。 |
| Actions performance metrics    | 只有觸發時間仍無法量測耗時；需可對應至同一執行的開始、完成及結果。                                                             |

## 版本化資料洞察

Content → Versions 可初始化、建立分支、提交或移除文字資料、比較歷史、Fork、提出與快轉合併 PR。Insights 與工作區共用 repository.versionControl.read 及依 Actor／Owner／Repository 區分的快取；週統計只包含預設分支可達歷史，UTC 每週日分組，未初始化顯示提示而非零值。Frequency 使用文件數而非程式碼行數，Fork 清單最多檢查 32 個候選，不宣稱完整計數。詳見[領域模型](../../src/contexts/repository/model.md#資料版本控制最小-domain-module)及[頁面驗收](../../tests/e2e/repository-versions.spec.ts)。

## Pulse 圖表

有關閉紀錄時，Pulse 按需載入 TanStack Charts 的 React adapter，使用查詢回傳的 UTC 每日關閉次數繪製長條圖。圖表與輔助科技可讀的逐日清單共用同一組資料，7 天及 30 天的期間由既有路由控制。

## 本地驗收紀錄

[歷史本地驗收紀錄](../archive/repository-insights-local-verification.md)
