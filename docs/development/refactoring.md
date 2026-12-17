# 四個 Context 與通道重構計畫

以 [Domain Map](../../src/contexts/domain-map.md) 判斷所有權，依[架構矩陣](architecture.md)限制匯入，按[操作清冊](operations.md)核對公開入口。此計畫說明交付順序，不授予部署、正式資料改寫或啟用新渠道的權限。

## 基準與範圍

四域歸屬及取捨見 [ADR-0001](../architecture/adr/0001-context-boundaries.md)。從 `f302ca6` 移交後，沿用既有 HTTP、RPC、Query Key、Operation ID 與資料鍵。LINE 接線以 `183aea3` 為回退基準。[通道實作](../../src/adapters/README.md)與平台 SDK 各依其技術責任維護。

以 `f4843ad` 為交易重構前基準，`0bc9954` 已清除 Bootstrap 的 47 次原生解包及 4 個隱含回呼參數。全目錄持續驗證。以下批次是回歸清單，不代表全部待辦。

## 組裝與來源移交

相對 `fcaec63`，Bootstrap 直接呼叫 Domain 的 11 處改由來源使用。以[型別檢查](verification/ast.md)防止組裝根及協定 Adapter 直接執行領域函式。此數字不包含手寫政策或持久化端依來源契約執行的判斷。

| 入口與原風險                                         | 現行責任                                                                                                                                  | 回歸證據                                   |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Repository 的 `changeResource` 混合 Owner 與欄位權限 | [管理用例](../../src/contexts/repository/application/commands/repository/manage-repository.ts)解析實際 Owner 與操作。持久化端以原版本提交 | 移轉後原授權失效、封存及衝突後重讀         |
| Issue、Discussion、Wiki、通知及預約的重送            | [Repository](../../src/contexts/repository/ports.md)決定事件、版次、收件與終態。Adapter 只套用來源計畫                                    | 改派、撤權、同鍵異意圖、部分失敗與交易回滾 |
| 登入、名冊、邀請與群組                               | [IAM](../../src/contexts/iam/ports.md)驗證來源事實，入站端解析協定                                                                        | 重綁、撤權、提交後重送及同意版次           |
| 收錄、轉正、移交與期限                               | [Project](../../src/contexts/project/ports.md)協調版本、引用與合法轉移                                                                    | 同一 Scope、重送及競爭只產生一項來源事實   |
| 人力、財務及檔案                                     | [Resource](../../src/contexts/resource/ports.md)重驗參與、核准與固定版次                                                                  | 角色變更、錯誤世代、積分沖銷鍵及擷取失敗   |
| 摘要、排程及 Worker                                  | [來源與通道接線](../../src/bootstrap/README.md)注入具名工作，執行器管理停止與重試                                                         | 收件人變更、故障隔離與有界重送             |

## 領域模型與寫入權威

以 `daa5fd7` 比對本批切片。四域仍有 53 個 Domain 直屬模組、135 個正式 TypeScript 檔案。以下數量按模組目錄統計，不以匯出名稱推算 Aggregate 數。沿用 84 個集合的歸屬及既有操作。依[架構圖](architecture.md)追蹤靜態匯入，依[來源關係](../../src/contexts/domain-map.md)核對執行期授權與提交。

| 範圍與既有分散點 | 歸位後的決策與對外責任 | 反例或讀回 |
| --- | --- | --- |
| IAM（15）名冊操作與 Owner 篩選 | [Team](../../src/contexts/iam/domain/relationship/team.ts)決定五種結構轉移。用例核對帳戶識別、當前名冊及版本，再要求條件提交 | 同版異帳戶、循環父層、舊 Team 世代 |
| Repository（28）兩個團隊清單與刪庫查詢 | [治理](../../src/contexts/repository/model.md)統一 Grant 資格、移轉、歷史留存阻擋條件。Adapter 逐項限量查詢，有命中即停止 | 跨組織、重建團隊、留存任一事實就拒絕刪除 |
| Repository 的 Pulse、Traffic 組合 | 保留時間窗及計量純政策。Application 按觀看者組合[統計](../../src/contexts/repository/application/queries/insights/read-insights.ts)及[活動摘要](../../src/contexts/repository/application/queries/pulse/read-pulse.ts) | 窗外參與者不得計入，低權限不處理明細 |
| Resource（4）Human 與 Activity 接線 | [Human](../../src/contexts/resource/ports.md)核對預期本人、授權、配對及區間。沿用 Repository 觀測、事件與待送契約 | 本人錯配不開交易，無效起點不能結束，回滾不留收據 |
| Financial 的六種預算操作及 Points 判準 | [預算](../../src/contexts/resource/domain/financial/budget.ts)決定容量與版本轉移。沿用單一積分帳本、帳戶初值及授權判準 | 超配、撤權、原交易重複沖銷、核准與扣額不可拆分 |
| Information 的多處揭露判斷 | [知識條目](../../src/contexts/resource/domain/information/knowledge-entry.ts)統一狀態資格。用例仍逐一查證固定版本與來源權限 | 已撤回或未知狀態、版次仍在但來源撤權 |
| Physical 的異動與歷史解碼 | [存量](../../src/contexts/resource/domain/physical/record.ts)統一操作集合及單件紀錄，用例比對重送意圖 | 未知異動即使有起訖位置也不可移交，批次收據與單件數量分開驗證 |
| Project（6）轉正、分頁與欄位更新混在持久化端 | [用例與契約](../../src/contexts/project/ports.md)在交易內協調目的 Issue。Item 保留身分及欄位，Application 重驗來源並組合投影 | [同版異鍵、重送、撤權及跨專案隔離](../../src/contexts/project/tests/integration/project-field/manage-fields.test.ts) |

在 Project 欄位、草稿及公開性、Repository 公開性及摘要訂閱、Financial 裁決與沖銷共用[安全的相鄰版本比較](../../src/core/resource/version.ts)。零版不接受負版本重送，各域另驗原意圖、結果與授權。

保留四域、原有 Issue 與獨立 ProjectTask。移動查詢與轉正協調，合併資格判準，提取既有模型的轉移，移除重複轉送及失效的持久化匯出。未新增獨立模型、歷史副本或共用資源狀態機。新增模型前須把官方產品、REST 及 GraphQL 語意和本域差異寫明。無對應或政策未定時先取得裁決。

### Project 的 GitHub 語意對照

[Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects)的欄位、迭代與視圖用來規劃工作。[Repository 連結](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/adding-your-project-to-a-repository)提供導覽。[REST Items](https://docs.github.com/en/rest/projects/items)區分收錄和來源內容。[GraphQL Projects](https://docs.github.com/en/graphql/reference/projects)區分 ProjectV2Item、DraftIssue 與轉正操作。據此復用既有 Item、欄位與草稿。目的 Repository 仍掌握 Issue 寫權。個人 Task 明示移交、同次交易及收據是本專案契約，不能由公開 API 推斷 GitHub 的內部交易。

## 尚未完成

| 負責方       | 現況與風險                                                                                                                              | 結案證據                                                       |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 通道與各來源 | [用例語意複核](verification/use-case-semantics.md#尚需證明的風險)仍須人工比對無型別回呼、相容分派及持久層的業務條件，並核對實際讀取成本 | 逐一路徑比對授權、重送及失敗結果，刪除重複決策並補正式入口測試 |
| 發布負責人   | 模擬驗證無法證明正式平台設定                                                                                                            | 依[發布前核對](#發布前核對)保留真機、外部服務及復原證據        |

## 執行順序

| 批次         | 交付範圍                                                                                                                    | 可驗收結果                                                                                     |
| ------------ | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 0 基準       | 以主分支建立隔離工作樹。核對 343 項操作及 84 個集合的移交清單、角色、路由、查詢鍵與直接依賴                                 | 四域無循環。逐項比對 ID、驗證要求、輸出、狀態碼及資料鍵，不能只看總數                          |
| 1 綁定       | 從 IAM 的 manageLineGroup、GroupBindingSettings 追到 Account 接線及 Firestore。逐步移出接線中的決策，保留來源資格與能力窗口 | 同時綁定只有一方成功。Bot 離群、資源換代、撤權、舊證明與重送都不產生第二筆成功紀錄             |
| 2 群組操作   | 以 LINE 簽到及簽退切出完整流程。IAM 提供綁定證據，Resource.Human 決定參與資格，Repository 控制資源讀權、活動及收據          | 同一嘗試共用不透明 TransactionScope。重送只成立一次，拒絕或回滾不產生成功回覆                  |
| 3 可靠派送   | 拆開 Inbox 收件、Outbox 排程和 LINE 協定。來源決定收件資格，技術層處理租約、回執及重試                                      | 測試批次部分失敗、過期租約、未知結果、重複推送與取消。外部呼叫不在可重試交易內                 |
| 4 對話與公告 | 在 Repository 內逐一核對來源、附件、摘要、Tools、公告與已讀。查封存、摘要及工具接線中原生交易的使用點                       | 撤權、撤回或來源版本變更後不得重用失效資料。確認與派送有唯一來源，費用與資源寫入沿用其來源契約 |
| 5 技術邊界   | 逐一移交已有消費端的持久化、整合及訊息實作。維持 Bootstrap 原生交易依賴為零，核對授權與 SDK 邊界                            | 每移交一處，同批改接消費端、刪除舊路徑、更新依賴圖及正反測試。無具體需求不加轉送層             |
| 6 Rich Menu  | 從正式定義列出 18 個按鈕，逐一記錄選單位置、動作、意圖、操作或導覽目標、身分、拒絕結果、讀回及測試                          | 18 項逐一驗收。純導覽驗目的頁與返回，寫入驗授權、冪等與持久化。未接線項目明列缺口，不虛構操作  |
| 7 發布準備   | 完成受影響入口的真機及預備環境驗收，指定發布負責人、告警與回退版本                                                          | 審核授權拒絕、重送、待送工作積壓及讀取成本。只有模擬證據時不得標成真實平台已驗收               |

第 1 至 3 批依序建立一條可回歸的業務流程。第 4 批可先盤點，涉及派送的切換須沿用第 3 批語意。第 5 批的依賴檢查隨每批補齊。第 6 批可立即盤點，最後再跑完整旅程。Telegram 僅保留既有私聊 /ping，新增 Callback Query 或 Mini App 能力須另定需求。

## 每批如何交付

1. 固定起始 SHA、範圍及消費者。先讀適用 AGENTS 與 Override，對照權威契約。套件行為用 Context7 和鎖定版本確認。Graphify 找候選路徑，原生 TypeScript LSP、AST 及型別檢查器核對實際引用。
2. 先建立拒絕、競爭、重送及讀回基準。用 Oracles 探索可獨立建模的不變量，最小反例落入正式測試。若技術介面已符合需要，沿用現有 Port。
3. 同批更新程式、公開契約、映射、文件及測試。執行格式、型別、lint、架構及相關測試。影響前端載入時驗證正式 build 和 bundle。以獨立連接埠及暫存資料執行 Emulator，Playwright 單 worker 分批跑，避免與大型建置爭用記憶體。
4. 比對異動與實際副作用。只移除已完成且驗收通過的臨時 Override。提交後核對遠端 SHA，再回收本批工作樹。記錄未驗證平台與剩餘風險。
5. 若有跨租戶讀取、撤權失效、重複寫入、公開契約漂移或未授權資料遷移，停止發布。以反向提交回復該批程式，保留既有收據與事件身分。先核對未知派送結果，再決定是否重試。涉及資料格式變更時，另備雙向相容、備份與復原演練。

## 發布前核對

此輪僅建立可回歸的程式與模擬證據。[18 格驗收矩陣](integrations/line/README.md#18-個按鈕的驗收對照)區分路由、來源操作與真機證據。正式發布前將下列證據記在同一份發布紀錄。

| 責任角色        | 應核對的證據                                                                                                                        | 停止條件                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 發布負責人      | 記錄當班姓名、候選 SHA、部署環境、最後成功版本及回退演練。以同版預備環境測試登入、撤權及跨租戶隔離                                  | 缺少負責人、版本不符、越權或重複寫入               |
| LINE 整合負責人 | 測試 Channel 真機逐格開啟與返回、切換頁籤、拒絕後重讀、離群及重送。另驗真實模型的改期、多媒體與每日摘要                             | 失效證據仍可見、通知對象不符，或同一動作重複成立   |
| 維運負責人      | 用一致負載比較授權拒絕、重送次數、Firestore 讀取量、`lineJobs` 與 `lineDeliveries` 最久待送時間、未確認件數。核對告警已送達當班人員 | 佇列持續累積、重送逾安全窗口、讀量偏離基準且未查明 |

尚無上述真機、預備環境及告警交付證據時維持待驗收。回退依本頁交付步驟保留原有收據與事件，另核對部署平台的最後成功版本。程式基準不代表正式環境已部署該版本。
