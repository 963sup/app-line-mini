# Repository Insights 設計與來源契約

## 目標與責任

讓具資格的使用者以具名查詢理解 Repository 的實際協作、版本、流量、依賴與工作流結果；以具名命令執行可驗證的版本協作。Repository 持有來源事實，IAM 判定資格，App 組合視圖；Infrastructure 依來源 Port 實作讀取、交易及傳輸，不另建統計權威。

視圖口徑、限制及來源以下文與 [Repository 模型](../../../../src/contexts/repository/model.md) 為準。版本視圖使用 repository.versionControl.read，Pulse 使用 repository.pulse.read；Community、Traffic、Dependency、Actions metrics 使用相應具名操作。Traffic 觀測不是可由人工任意填入的計數。Network、Dependency、Actions 的可觀察結果不可超過實際來源；內部投遞觀測不是 Runner 執行或計費結果。

以讀取洞察的成功路徑為例。各方代表邏輯責任，只有已授權的結果能用於統計。

![洞察查詢與資格核對順序](../../diagrams/c4/C4Dynamic.png)

[Mermaid 圖源 · C4Dynamic](../../diagrams/c4/C4Dynamic.mmd)

所有十二個入口沿用 Repository 主導覽及現行 IAM。People 為組織庫額外治理頁，不計入十二項。統計均為唯讀投影；唯一新增的觀測命令是具名瀏覽事件，且不得由 loader、預取或讀取交易隱式寫入。

| 入口                        | 來源與計量口徑                                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Pulse                       | 已記錄 Issue 建立、關閉事件及同 UTC 7／30 日區間的本庫原生 Commit、目前可讀 PR 建立／關閉／合併。                                   |
| Contributors                | 原 Issue 建立者與版本作者分列；預設分支可達提交按 4／12／52 週、作者及文件增改刪分組。                                              |
| Community                   | 最近 14 個 UTC 日的已保存討論與留言建立、每日帳戶去重、最早可追溯參與、已登入討論頁瀏覽。舊資料或候選上限造成覆蓋不完整時明示。     |
| Community standards         | Description 與預設分支非空 Data document 的約定名稱；八項存在性檢查與獨立的 ACCESSIBILITY.md 項目，不是合規認證或模板啟用。         |
| Traffic                     | 最近 14 個 UTC 日已登入、完整讀權且可見頁面至少 500ms 的觀測。每日請求去重、每日帳戶去重、熱門頁區段；未觀測日未知。                |
| Commits                     | 預設分支可達歷史，每週／每日提交量，4／12／52 週篩選；已覆蓋週補零，覆蓋前不推測。                                                  |
| Frequency                   | 每週文件新增、修改、移除及 Data 文字行數增刪分列。                                                                                  |
| Dependency                  | 既有 Issue blocks 方向；同庫及跨庫兩端皆須可讀。每方向最多檢查 100 候選；不是傳遞依賴或套件圖。                                     |
| Network                     | 顯示本庫保留的 Commit DAG、每條父子連線與 Branch HEAD，包含合併提交的兩條父邊。範圍不涵蓋所有 Fork 的完整拓撲。                     |
| Forks                       | 目前可讀直接衍生庫、所有者、來源建立時間與狀態文件更新時間；至多檢查 32 候選。                                                      |
| Actions usage metrics       | 公開 Workflow 用量與內部 Issue 關閉訂閱分列。近 168 小時保存的 Run、已觀測投遞嘗試與總耗時，非計費 Runner 分鐘。                    |
| Actions performance metrics | 真實訂閱投遞嘗試結果、開始至持久化或錯誤觀測時間、收據平均排隊及持久化延遲、逐日平均、待投遞數。不是 Job 終態帳本；失敗後仍可重送。 |

### 版本統計與來源追溯

Commits 保留空提交。Contributors 可依可見 UTC 週範圍同步篩選版本排名、圖表與明細，不影響 Issue 統計。Contributors 另排除無資源差異的提交，趨勢涵蓋全部符合條件的作者，卡片按選定的提交量、Data 新增或刪除行數列出前 100 名，超過行數比較預算的作者顯示未知並排在最後。Pulse 的前 15 名採相同規則，期間由 Pulse 決定。原有全分支本庫提交摘要保留獨立口徑。PR 建立、關閉（含重開前）、合併分列事件，連回目前可讀的請求。Issue 建立清單僅計保存的建立事件。

Commits 與 Frequency 的 week、Commits 的 day 由 UTC 日期定位，僅可選授權投影內的週與日期。選取週或日只篩選明細，不改期間總數。文字行數只比較 Data 內容，正規化 CRLF 並忽略檔尾換行差異。相同前後綴移除後，以最長共同子序列計算最少增刪，每次查詢共用 200 萬格比較預算。任一項超限時整週文字統計顯示未知，文件統計照常顯示。

## 來源與授權

- 版本視圖共用 \`repository.versionControl.read\`；新建庫沒有提交；既有或顯式建立的空 Commit 仍計入提交歷史，複製歷史不計為 Pulse 的本庫新增 Commit。未初始化與已初始化零活動是不同狀態。
- \`repository.community.insights\`、\`repository.dependency.read\`、\`repository.traffic.read\`、\`repository.actionRun.metrics\` 依各自具名意圖讀取 Repository 的來源事實。Traffic 和內部 Actions metrics 須有 Maintain 或 Admin 角色（封存後仍可讀），Community／Dependency 使用完整讀權。Dependency 兩端重驗權限，不公開不可讀端點或其數量。
- \`repository.traffic.observe\` 核對可信 Actor、當前 Owner 與完整讀權；日內雜湊識別、頁面區段、請求識別同交易保存與去重。每庫每日最多 1000 筆，拒絕不變更狀態。資料只回傳聚合，不存原始 IP、URL 或跨日識別；TTL 為 UTC 日起 14 日；讀取僅涵蓋最近十四個 UTC 日。瀏覽為最佳努力觀測，匿名、下載、Clone 尚無正式收集。瀏覽器只傳送 GitHub、LINE、其他外部、站內或未知分類，來源為自報資訊，不可用於授權。舊紀錄視為未知。來源與熱門內容均按觀測次數排序；未部署 TTL 前不宣稱自動過期已生效。
- Discussion 建立交易新寫入獨立 createdAt；留言沿用既有不可變建立事實。不回填舊資料、Reaction 或答案歷史；最早可追溯不等於真正首次。討論候選 200、每串留言候選 100，顯示不完整標記。
- Actions 的原有內部事件訂閱不加入公開 Workflow 目錄。成功的 DeliveryAttempt 與收據和待投遞移除共同提交；實際回報錯誤後以獨立交易記錄 delivery-error，不覆寫同 attempt 成功收據。失敗觀測亦可能不可用，故只計已保存嘗試；30 日 TTL。歷史 Run 未記 startedAt 不推測時間。每次讀取各最多 500 筆候選。
- 無新統計資料庫、跨域雙寫或歷史重建。來源契約及實際讀取結果才是事實；所有畫面區分未知、零值、未初始化及容量限制。

## 導覽

Repository 根網址與 Content 預設進入文件 /content/documents。Content 分頁依序為檔案 /content/files、文件 /content/documents。檔案管理上傳與版次，支援勾選一至三份 PDF 版次，透過 AI 提取工項，核對後才建立新文件。切換分頁保留分支。詳見 [Content 規格](../../../../src/contexts/repository/CONTEXT.md#從檔案衍生工項)。名稱與星號、關注、Fork 同列。分支選擇、分支及提交數位於名稱下方、主導覽上方；既有上傳 Files 明示為獨立版次及固定證據，不隨 Branch 切換。Branches /content/branches、Commits /content/commits 保留 branch search；Pull requests /pulls 為主頁籤，Fork /fork 為資源標頭入口。舊 /content/versions 重導向主要內容頁。新建根庫顯示一個預設 main 分支、零提交；初始 HEAD 為 null，首次提交資料時建立 Root Commit 並更新同一分支。需要真實 HEAD 的操作維持不可用；舊無版本文件的容器仍沿既有首次提交／顯式初始化入口，不回填歷史。

/insights 重導向 /pulse；其他維持 /insights/$section。版本週期由 weeks search（4、12、預設 52）定位，Pulse 由 days（7／30）定位。未知 section 回應 not-found。組織庫 People 維持既有授權。打卡紀錄位於自動化的 `/actions/activity`，舊的 `/insights/activity` 連結轉往該頁並保留場次參數。

## 驗收

[版本領域測試](../../../../src/contexts/repository/tests/domain/version-insights.test.ts) · [來源領域測試](../../../../src/contexts/repository/tests/domain/source-insights.test.ts) · [來源交易驗收](../../../../src/contexts/repository/tests/integration/insights/source-insights.test.ts) · [正式 UI 驗收](../../../../tests/e2e/repository-versions.spec.ts)。驗證實際提交、分支、Fork、合併、規範文件、討論、瀏覽、阻擋關係、Run 與投遞失敗／恢復；撤權後不得重讀舊範圍。既有主頁籤、手機版、舊網址及 Issue 來源入口持續驗收。

版本治理擴充後，Network 依完整可達 DAG 呈現每個實際父提交。預設分支週統計按可達 Commit 去重並排除多父合併，根提交與空快照比較；PR 重新開啟保留先前關閉事實。公開 Actions 目錄包含 Snapshot inventory；公開 Run 及內部訂閱投遞仍為不同來源，不混用 Runner 計費或成功率。

Network 可沿實際父子邊雙向選取。Network 與 Forks 不依賴預設分支的週統計。Forks 按目前可讀直屬清單與搜尋條件統計 UTC 建立週，選週只篩選清單。所有日期包含圖表範圍以外的項目。此分布不表示歷史總量或提交活動。

共用時間圖表的對比與單序列柱狀圖數值標籤偏好依圖表類型在本機保存。展開縮略導航可拖曳或選取首末日期，僅縮放該圖與其資料表。CSV 匯出目前範圍內可見序列，保留正負值，未知留空。SVG、PNG 匯出目前繪圖區。Traffic 預設分圖並可合併比較，十四日合計只加總已記錄的瀏覽次數，另列觀測天數。來源與內容可切換單一 UTC 觀測日，分組顯示日內不重複訪客，不能加總作為跨日訪客數。Forks 清單與樹狀檢視共用相同可讀直屬集合。

Pulse 活躍議題以期間建立或關閉的本庫編號聯集計算，活躍合併請求以建立、關閉、合併的可讀編號聯集計算。預設分支文件增改刪為逐提交變更次數。Actions 失敗投遞耗時只累計投遞開始至觀測錯誤的時間，不表示最終工作失敗或計費時數。

### 公開執行、關係與參與統計

- Actions 以已載入公開清單的 Attempt 排隊日期選取最近 7、14、30 個 UTC 日。失敗率分母僅含成功與失敗，取消占比使用所有符合條件的嘗試，重試率按其中有第二次以上嘗試的 Run 去重。時間戳不全不納入平均值。七日觸發總數與內部投遞另列。
- 依賴健康檢查依雙端可讀的 Issue 阻擋邊去重，分別呈現兩端尚未關閉的阻擋與可見子圖內的循環。無權讀取不能推斷刪除。
- Network 與 Forks 可逐層選取可讀上游或直屬衍生庫，最多四層且不重訪。每層比較兩端預設分支的可達提交集合，列出共同祖先及雙向差異。沒有共同歷史或讀取失敗不顯示差距數字。
- 社群最近 14 個 UTC 日按討論與留言、Issue 建立與關閉、可讀 PR 建立與合併計算，跨來源在伺服器按帳戶去重。首次參與限於可見保留紀錄。Issue 最多讀取 500 筆事件，超限顯示覆蓋限制。

## 已採用範圍與限制

| 能力                                          | 設計邊界                                                                                                                                                                    |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branch lifecycle、保護政策                    | 依來源分支 HEAD、預設指標、名稱唯一性、PR 引用及政策，在提交時重驗。                                                                                                        |
| PR 草稿、審查、留言、重開、固定版本更新及合併 | 以固定版本定位審查與差異，保留來源和目的版本；快轉沿用來源提交，分歧時依版本模型進行三方合併，衝突不得靜默覆寫。                                                            |
| Tag、Fork、Topics、Properties、Template       | 固定版本標記、具名快轉同步與受治理分類；來源資格和可複製內容範圍各自核對。                                                                                                  |
| Actions                                       | 公開 Snapshot inventory Workflow、啟停、觸發、取消、重跑及固定產物；沿用 [Actions 契約](../../../../src/contexts/repository/domain/actions/README.md)，不提供任意程式執行。 |

上述為已採用設計範圍，交付狀態以正式操作及當前測試確認。File／Wiki 的獨立版本邊界、資料容量、Fork 拓撲及現有協定限制維持來源契約。完整 Git Protocol、YAML、任意 Runner、Package Registry、Pages、程式碼掃描不是必要前提。Releases、Checks／Commit Status、Repository Webhooks 明確排除於本次採用範圍；不得從 LINE Webhook 或內部 Run 推定這些能力已存在。

## 公開契約與版本治理驗收

HTTP 與 RPC 依實際消費者選用；同一意圖維持具名 Operation、來源用例、輸入、輸出、身分及交易。REST 資源路徑不代表 GitHub API 相容；本庫 UUID 與 GitHub SHA 不等價。已發布入口保留相容行為。實際路由與操作見 [API 清冊](../../../../src/routes/api/README.md) 及 [Operation 指南](../../../development/operations.md)。

變更時驗證來源讀權與撤權、版本／分支競爭、保護政策、拒絕後狀態、重送、實際 Run／Attempt 結果及可見產物。正式部署、完整瀏覽器回歸與原始盤點結果分開認定；歷史架構圖、候選 API 清冊及測試紀錄由 Git 保存。

產品語意參考 [GitHub REST](https://docs.github.com/en/rest)；採用新能力須有具名需求與來源契約，不以外部 API 覆蓋率作為目標。
