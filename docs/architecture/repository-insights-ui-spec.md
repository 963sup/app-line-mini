# Repository Insights UI 與來源契約

所有十二個入口沿用 Repository 主導覽及現行 IAM。People 為組織庫額外治理頁，不計入十二項。統計均為唯讀投影；唯一新增的觀測命令是具名瀏覽事件，且不得由 loader、預取或讀取交易隱式寫入。

| 入口                        | 來源與計量口徑                                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Pulse                       | 現有 Issue 關閉事件及同 UTC 7／30 日區間的本庫原生 Commit、目前可讀 PR 建立／關閉／合併。                                           |
| Contributors                | 原 Issue 建立者與版本作者分列；預設分支可達提交按 4／12／52 週、作者及文件增改刪分組。                                              |
| Community                   | 最近 14 個 UTC 日的已保存討論與留言建立、每日帳戶去重、最早可追溯參與、已登入討論頁瀏覽。舊資料或候選上限造成覆蓋不完整時明示。     |
| Community standards         | Description 與預設分支非空 Data document 的約定名稱；八項存在性檢查，不是合規認證或模板啟用。                                       |
| Traffic                     | 最近 14 個 UTC 日已登入、完整讀權且可見頁面至少 500ms 的觀測。每日請求去重、每日帳戶去重、熱門頁區段；未觀測日未知。                |
| Commits                     | 預設分支可達歷史，每週／每日提交量，4／12／52 週篩選；已覆蓋週補零，覆蓋前不推測。                                                  |
| Frequency                   | 同一可達歷史的每週文件新增、修改、移除；不是程式碼行數。                                                                            |
| Dependency                  | 既有 Issue blocks 方向；同庫及跨庫兩端皆須可讀。每方向最多檢查 100 候選；不是傳遞依賴或套件圖。                                     |
| Network                     | 本庫保留的多父 Commit DAG，真實父子連線與 Branch HEAD 標記。不是多父合併圖或所有 Fork 的完整拓撲。                                  |
| Forks                       | 目前可讀直接衍生庫、所有者、來源建立時間與狀態文件更新時間；至多檢查 32 候選。                                                      |
| Actions usage metrics       | 公開 Workflow 用量與內部 Issue 關閉訂閱分列。近 168 小時保存的 Run、已觀測投遞嘗試與總耗時，非計費 Runner 分鐘。                    |
| Actions performance metrics | 真實訂閱投遞嘗試結果、開始至持久化或錯誤觀測時間、收據平均排隊及持久化延遲、逐日平均、待投遞數。不是 Job 終態帳本；失敗後仍可重送。 |

## 來源與授權

- 版本視圖共用 \`repository.versionControl.read\`；新建庫沒有提交；既有或顯式建立的空 Commit 仍計入提交歷史，複製歷史不計為 Pulse 的本庫新增 Commit。未初始化與已初始化零活動是不同狀態。
- \`repository.community.insights\`、\`repository.dependency.read\`、\`repository.traffic.read\`、\`repository.actionRun.metrics\` 依各自具名意圖讀取 Repository 的來源事實。Traffic 和內部 Actions metrics 須有 Maintain 或 Admin 角色（封存後仍可讀），Community／Dependency 使用完整讀權。Dependency 兩端重驗權限，不公開不可讀端點或其數量。
- \`repository.traffic.observe\` 核對可信 Actor、當前 Owner 與完整讀權；日內雜湊識別、頁面區段、請求識別同交易保存與去重。每庫每日最多 1000 筆，拒絕不變更狀態。資料只回傳聚合，不存原始 IP、URL 或跨日識別；TTL 為 UTC 日起 14 日；讀取僅涵蓋最近十四個 UTC 日。瀏覽為最佳努力觀測，匿名、下載、Clone、外部來源尚無正式收集；未部署 TTL 前不宣稱自動過期已生效。
- Discussion 建立交易新寫入獨立 createdAt；留言沿用既有不可變建立事實。不回填舊資料、Reaction 或答案歷史；最早可追溯不等於真正首次。討論候選 200、每串留言候選 100，顯示不完整標記。
- Actions 的原有內部事件訂閱不加入公開 Workflow 目錄。成功的 DeliveryAttempt 與收據和待投遞移除共同提交；實際回報錯誤後以獨立交易記錄 delivery-error，不覆寫同 attempt 成功收據。失敗觀測亦可能不可用，故只計已保存嘗試；30 日 TTL。歷史 Run 未記 startedAt 不推測時間。每次讀取各最多 500 筆候選。
- 無新統計資料庫、跨域雙寫或歷史重建。來源契約及實際讀取結果才是事實；所有畫面區分未知、零值、未初始化及容量限制。

## 導覽

Repository 根網址與 Content 預設進入 /content/files。分支選擇及提交資訊在版本化資料清單上方；既有上傳 Files 明示為獨立版次及固定證據，不隨 Branch 切換。Branches /content/branches、Commits /content/commits 保留 branch search；Pull requests /pulls 為主頁籤，Fork /fork 為資源標頭入口。舊 /content/versions 重導向主要內容頁。新建根庫顯示一個預設 main 分支、零提交；初始 HEAD 為 null，首次提交資料時建立 Root Commit 並更新同一分支。需要真實 HEAD 的操作維持不可用；舊無版本文件的容器仍沿既有首次提交／顯式初始化入口，不回填歷史。

/insights 重導向 /pulse；其他維持 /insights/$section。版本週期由 weeks search（4、12、預設 52）定位，Pulse 由 days（7／30）定位。未知 section 回應 not-found。組織庫 People 與 Activity 維持現有授權及頁面。

## 驗收

[版本領域測試](../../src/contexts/repository/tests/domain/version-insights.test.ts) · [來源領域測試](../../src/contexts/repository/tests/domain/source-insights.test.ts) · [來源交易驗收](../../src/contexts/repository/tests/integration/insights/source-insights.test.ts) · [正式 UI 驗收](../../tests/e2e/repository-versions.spec.ts)。驗證實際提交、分支、Fork、合併、規範文件、討論、瀏覽、阻擋關係、Run 與投遞失敗／恢復；撤權後不得重讀舊範圍。既有主頁籤、手機版、舊網址及 Issue 來源入口持續驗收。

版本治理擴充後，Network 依完整可達 DAG 呈現每個實際父提交。每週文件變更沿第一父提交比較，提交統計按可達 Commit 去重；PR 重新開啟保留先前關閉事實。公開 Actions 目錄包含 Snapshot inventory；公開 Run 及內部訂閱投遞仍為不同來源，不混用 Runner 計費或成功率。
