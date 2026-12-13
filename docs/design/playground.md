# 產品 Playground

Playground 是產品展示、能力探索、互動實驗與旅程設計的共用工作區。從 `/tools` 進入，沿用實際登入者、正式頁面與公開操作契約。架構約束與變更驗收見[架構](../development/architecture.md)。

## 資訊架構

| 區塊           | 使用者能做什麼                                   | 目前交付                                                                                    |
| -------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Tools          | 開啟日常業務操作                                 | 正式業務工具目錄                                                                            |
| 完整能力       | 依 Context 探索既有功能                          | 16 個 Context、平台工具、正式頁面及僅有 API 的操作契約                                      |
| Demo Resources | 從資源及其關係探索正式頁面                       | User、Enterprise、Organization、各自的 Team、Repository、Project、正式行程與模擬 LINE Group |
| Scenarios      | 按業務步驟走訪不同領域的操作                     | 從 Repository 建立 Issue、加入 Project、重讀已收錄項目；改期並取消跨日示範行程              |
| Activity       | 核對目前登入者、資源、操作、資格和政策，重讀結果 | Issue 與專案的狀態入口、正式行程、簽到簽退與通知。事件可見性取決於來源契約                      |

定位用的 URL 搜尋參數由 TanStack Router 驗證，各區切換時保留已選的資源定位。進入正式入口後，由來源頁面與用例取得最新狀態及實際權限。現行分類、僅有 API 的能力與待接能力見[能力與作用域](../development/playground.md#能力與作用域)。可操作能力從正式 UI 進入。只有 API 的能力維持原操作契約，尚未交付的能力維持明確標示。

示範儲存庫的 Content → Files 沿用 Content File 的正式上傳、固定版次及下載。Issue 與 Contract 的證據連結回到相同的檔案詳情。

## 示範資源與身分

Demo User 擔任資源建立者。Demo Organization 歸附 Demo Enterprise，兩者分別擁有 Team，企業 Team 透過正式連結參與組織。組織持有 Repository 與 Project，Project 保存同 Owner 的庫導覽連結，個別 Issue 收錄另由 Project 持有項目關係。Demo LINE Group 是既有 LINE 模擬器的合成群組，經 Interaction 的群組觀測與綁定操作接到 Repository，初始未啟用任何渠道能力。具體關係與查閱權限依[領域地圖](../../src/contexts/domain-map.md#resource-relationship)。

示範身分切換走帳戶選單的 **Sign out**。登出後選擇「重新登入」，再從本機 LINE 登入選擇器選擇 **Local developer** 或 **Local owner**，經既有 LINE 驗證、Firebase Auth 與 session 交換登入。前者是種子資源的建立者，後者可用於觀察未獲授權時的結果。在相同網址切換身分時，來源重新評估當前會話。資源定位參數僅作導覽。

## 情境組裝與結果觀測

「將儲存庫 Issue 納入專案規劃」從 Demo Repository 建立 Issue，在明細選擇「加入 Project」，再從 Demo Project 驗證結果。Repository 持有 Issue 與建立資格，Project 持有收錄狀態與管理資格。來源 Issue 的讀權與專案的寫權分別查核。重讀使用正式 Feature 與 Query，授權失敗沿既有入口回報。Repository 與 Project 的關聯和操作來源可由[正式操作清冊](../development/operations.md)追查。

「變更跨日交接時段」從示範庫的正式行程進入行事曆。具安排資格的 Actor 提交 UTC 起訖及所見版本，Schedule 在原 Repository 歸屬世代檢查政策與合法轉移。使用者可從 Activity 返回同一行程，查閱狀態與版本。可觀測資訊由 Schedule 公開契約提供。

Activity 中的 Actor 表示目前會話。Resource 和 Action 指出可查證的資源與旅程操作，Authorization 和 Policy 說明提交時適用的檢查，State 連到來源的實際讀取結果。此畫面未取得歷史操作者、個別拒絕原因或收錄事件的公開紀錄，因而保留來源頁的觀測範圍。簽到簽退與通知各有正式可讀入口。內部事件與重送紀錄仍依原運維及驗收路徑。新增 Event 欄位須有來源發布的可見契約與觀測證據。

## 環境隔離與資料生命週期

以專用 `demo-app-line-mini` Firebase Emulator 執行 Auth、Firestore、Storage。初始化前檢查三個服務皆在 loopback，且 Admin App 使用 demo 專案。工作區使用 `firebase-local` 模式與本機 LINE 模擬器。建立群組觀測不經外部回覆，正式外部效果沿既有 Port 與 Adapter。開發與驗收只使用合成資料和本機憑證。背景工作如需另啟，也須使用該次工作的 Emulator、模擬端點與測試憑證。

Seed 使用固定識別、正式查詢及建立收據重用已建立的資源。重複執行保留已提交操作。Reset 由操作者停止本次專用的暫存 Emulator，再以相同命令建立新的暫存環境。使用新的種子網址，重新登入以建立該環境的會話。正式建置只提供正常的 Tools 目錄。完整初始化步驟見[開發指南](../development/playground.md#初始化與重置)。

## 擴充與驗收

新增能力從領域地圖和操作清冊定位唯一所有者，確認具名契約、作用域與可見性，再把現有 Feature、Widget 或 Workflow 接入這個旅程。新增情境先說明 Actor、Resource、Action、Authorization、Policy、State、Event，定義跨步驟的部分成功與可重讀結果。依現行 UI 邊界由 Routes 組合具名導覽及 App 頁面。新增能力時同步更新來源文件、能力清冊和對應旅程，沿用既有契約驗收。

瀏覽器驗收應涵蓋種子重跑、群組綁定重讀、Scenarios 導覽、跨域收錄及從 Activity 重讀。[定向案例](../../tests/browser/playground.spec.ts) · [開發驗收入口](../development/pnpm.md#驗收入口)

## 業務工具的資源粒度

Tools 依 Context → Resource → Operation 排列。操作必須具備單一業務意圖、作用域、來源授權、業務規則、輸入、結果與驗收證據。操作粒度與頁面、HTTP path、檔案數無關；合法同域分派及共同交易保持內聚。以「與」「或」等複合語意作為審查訊號，不做機械拆分。

Account 操作範例：在本機 Playground 分別選取組織或企業，建立、查閱、更新名稱、刪除均使用現有正式 ownership 用例。企業建立需要明確選取符合資格的起始組織；刪除仍由來源檢查版本、Owner 資格與依賴，僅在本機 Tools 提供確認入口。其他 Resource 若僅接到正式頁面，標示開啟頁面；API-only 能力不提供假操作。既有完整能力、Demo Resources、Scenarios 與 Activity 繼續保留。既有通用 Tools 的合法 action 配對先於服務分派驗證；來源具名契約遷移及其他資源的逐項操作接線仍須以實際測試完成。

Repository Insights 的 Community、Community standards、Traffic、Dependency、Actions metrics 讀取面板共用正式具名 Query；Traffic observe 是頁面可見時的觀測能力，不提供人工造訪量按鈕。版本控制工作台沿用同一來源操作。詳細口徑見 [Repository Insights](../architecture/repository-insights-ui-spec.md)。
