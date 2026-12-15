# Repository Actions 領域契約

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

Actions 以 GitHub 官方文件為產品語意與操作體驗依據；IAM 評估資源存取，外部執行由具名 Integration 接線。

現行交付涵蓋公開 Snapshot inventory、手動觸發、啟停、排隊取消、重跑、固定產物與 Run 詳情，以及內部來源事件訂閱。固定 Snapshot inventory 也支援 Owner 明示設定的每日 UTC 03:00 時段與 Issue 結案觸發。通用多 Job、外部 Runner、YAML 與可重用 Action 仍非本次範圍。

## 自動化目錄

[目錄](automations.ts)保存穩定識別與事件對應。新增訂閱時同步驗證[接線](../../../../bootstrap/events/repository-event-bus.server.ts)與[契約測試](../../tests/contracts/actions/automations.test.ts)。待投遞紀錄使用既有訂閱名稱，改名須先規劃遷移。

- 公開 Workflow 可篩選、計量與查看執行紀錄。手動、每日與結案觸發共用同一個快照清冊。實際設定及操作權由庫內查詢回傳。
- 相關業務自動化只描述支援的規則。Repository 判定協作、指派、提及與 LINE 群組通知，並提供里程碑日期及讀權。Account 判定成就，透過共用排程評估[個人期限提醒](../../../account/CONTEXT.md#個人提醒與公告已讀)並保存送達收據。Finance 判定簽退送審資格。此處不披露訂閱者、財務結果或投遞紀錄。
- 內部結案收據僅供來源觀測，排除於公開清單、詳情與輸出契約。[儲存庫排程](../../../../bootstrap/operations/repository/actions/scheduled-actions.server.ts)負責待投遞事件、待處理 Run 與到期快照。帳戶刪除、跨來源提醒和訊息傳送沿用各自的處理器。

## 資源與歸屬

- Workflow 歸屬唯一 Repository。一個 Repository 可有多個 Workflow，一個 Workflow 可有多筆 Workflow Run。Workflow 的穩定識別須能跨更名追溯；啟用與停用是具名操作。
- Workflow Run 記錄一次觸發的執行，保存觸發來源、操作者或系統身分、輸入及實際採用的 Workflow 版本。重新執行在同一 Run 下新增 Attempt，保留舊次執行結果，並能分辨原觸發者與重新執行者。
- Job 的結果歸屬特定 Attempt，Step 的結果歸屬特定 Job。Log 和 Artifact 是執行產物，透過所屬執行紀錄定位，保存期限依其契約管理。
- 若需要可重用的 Action，將其定義為 Step 引用的獨立執行單元，明確記錄來源與版本。跨庫重用須有具名契約，並分別檢查來源政策與執行庫權限。
- 不得將 Actions、Workflow、Workflow Run 與 IAM 的 Action 混作同一概念。Actions 是頁籤與能力名稱，IAM Action 是授權評估中的操作意圖。

## 操作與授權

- 分別定義讀取、手動觸發、取消、重新執行、啟用及停用的前置條件及授權。手動觸發要求 Repository Write 能力及 Workflow 明確開放手動執行。提交處重檢目前資格、Repository 狀態、Workflow 版本及政策。
- 保留 Run 的狀態與結論。本次唯一原子 Job 允許排隊取消直接成立，完成後的同一 Attempt 不得改寫為另一個結論。重送同一觸發意圖不得建立第二筆 Run。並行重新執行不得重用 Attempt 序號。
- 狀態、日誌與產物讀取遵循當下的 IAM 決策，包括直接連結與撤權後讀取。執行身分使用明確且最小的資源權限。重新執行須檢查目前政策，不得藉原有紀錄取得新增權限。機密值不得出現在持久化輸入、日誌、產物或瀏覽器。
- 停用 Workflow 或封存 Repository 時阻止新的觸發，並保留依法可讀的歷史。執行中的 Attempt 如何終止、完成或保留，須由用例明確定義並驗收。
- 不得以通用 CRUD 取代觸發、取消與重跑，或以假執行結果冒充正式能力。

## 導覽與驗收

- Actions 作為 Repository 頂層頁籤，沿用 GitHub 的 Workflow 篩選、Run 清單與 Run 詳情層級。詳情以穩定 Run ID 定位；有實際執行資料時，依 Attempt、Job 與 Step 呈現結果。App Pages 組裝 Repository 公開 Feature，Route 接入頁面，授權與狀態轉移由用例維護。
- Actions 頁面僅列入公開目錄的工作流程；內部 Issue 關閉紀錄不出現在清單與直接詳情。內部訂閱者監聽 `issue.closed`。關閉交易依[父層 Event Bus 契約](../../CONTEXT.md#repository-event-bus)保存來源事件與各訂閱者的待投遞紀錄，提交後由 Actions 記錄 Run，Account 獨立判定個人成就。失敗保留待投遞紀錄。Vercel Cron 每日重送，正式設定須提供 CRON_SECRET。公開 Snapshot inventory 的事件與時間觸發使用下列具名契約；其他觸發方式須另有操作契約。
- 讀取快取使用 Repository 擁有的 Query Key，包含登入主體與 Owner。Actions UI 與工作區撤權處理共用同一前綴。[現行接線](../../CONTEXT.md)
- 不得在缺少正式執行能力與權限邊界時開放任意程式執行。
- 避免在缺少具體使用情境時預建 YAML 相容層、Marketplace 或自架 Runner。

[GitHub Actions 概念](https://docs.github.com/en/actions/get-started/understand-github-actions) · [手動執行 Workflow](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/manually-running-a-workflow) · [重新執行 Workflow 與 Job](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/re-running-workflows-and-jobs)

## 內部訂閱觀測

維持公開 Workflow 目錄的既有政策。由來源 observer 記錄實際 Issue 關閉投遞的 DeliveryAttempt：成功與 Run 收據同交易，回報錯誤後的獨立觀測交易不得覆寫同一成功事實；不阻止原待投遞恢復。Maintain／Admin 可讀已保存的聚合結果，無個別內部 Run 詳情公開。平均耗時為從訂閱開始至持久化或錯誤觀測，錯誤比例僅代表已觀測投遞嘗試。不是 Job 或 Runner 計費、終態失敗率。保留期限及限制見 [Insights 規格](../../../../../docs/architecture/repository-insights-ui-spec.md)。

## 最小可執行切片

[manual-workflow.ts](manual-workflow.ts) 定義固定快照、Run 與有界 Attempt；[應用流程](../../application/commands/actions/manual-workflow.ts) 負責授權、排隊、完成、取消及重跑。Run/Attempt 是唯一成果來源，Job/Step/Log/Artifact 由其實際結果呈現，非另一份工作狀態。每個 Run 最多 10 個 Attempt；重跑使用原 Commit，不使用最新 HEAD。公開目錄僅包含 snapshot-inventory；內部來源訂閱依舊不對外可執行。入口與操作 ID 見 [API 清冊](../../../../routes/api/README.md) 與 [操作清冊](../../../../../docs/development/operations.md)。

## 自動觸發

`repository.workflow.configureTriggers` 以當前 Owner 管理權、設定版次及請求收據設定 daily、issueClosed；預設皆停用。每日時段沿用現有 Vercel Hobby Cron（UTC 03:00 起算，不承諾分鐘精度），逾時復原合併錯過時段。來源結案事件由獨立具名 consumer 在投遞交易中處理；配置後的事件才符合資格。執行依設定者當前 Owner／Write 資格、來源歸屬世代、Workflow 啟用與 Repository 未封存，使用當時預設分支固定 Commit。Run ID 由庫、工作流程及來源事件 ID／到期時段唯一定位；結果與投遞確認或下次時段原子提交。原操作者欄記設定者，來源事件 Actor 另存。撤權停止自動執行，重新啟停使舊授權版本失效。只執行既有有界 Snapshot inventory，無任意程式執行。
