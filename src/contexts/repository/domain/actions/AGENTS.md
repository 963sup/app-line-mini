# Repository Actions 領域規則

Actions 是 Repository 內的自動化入口。Repository 維護 Workflow 定義及執行紀錄，IAM 評估資源存取。執行環境若有外部服務，由具名 Integration 接線。GitHub 官方文件作為產品語意與操作體驗的依據。

## 資源與歸屬

- **MUST** Workflow 歸屬唯一 Repository。一個 Repository 可有多個 Workflow，一個 Workflow 可有多筆 Workflow Run。Workflow 的穩定識別須能跨更名追溯；啟用與停用是具名操作。
- **MUST** Workflow Run 記錄一次觸發的執行，保存觸發來源、操作者或系統身分、輸入及實際採用的 Workflow 版本。重新執行在同一 Run 下新增 Attempt，保留舊次執行結果，並能分辨原觸發者與重新執行者。
- **MUST** Job 的結果歸屬特定 Attempt，Step 的結果歸屬特定 Job。Log 和 Artifact 是執行產物，透過所屬執行紀錄定位，保存期限依其契約管理。
- **MUST** 若需要可重用的 Action，將其定義為 Step 引用的獨立執行單元，明確記錄來源與版本。跨庫重用須有具名契約，並分別檢查來源政策與執行庫權限。
- **MUST NOT** 將 Actions、Workflow、Workflow Run 與 IAM 的 Action 混作同一概念。Actions 是頁籤與能力名稱，IAM Action 是授權評估中的操作意圖。

## 操作與授權

- **MUST** 分別定義讀取、手動觸發、取消、重新執行、啟用及停用的前置條件及授權。手動觸發限明確允許該觸發方式的 Workflow，並在提交處重檢目前的 Repository 狀態、Workflow 版本及政策。
- **MUST** 保留 Run 的狀態與結論。取消要求與取消完成分開記錄，完成後的同一 Attempt 不得改寫為另一個結論。重送同一觸發意圖不得建立第二筆 Run。並行重新執行不得重用 Attempt 序號。
- **MUST** 狀態、日誌與產物讀取遵循當下的 IAM 決策，包括直接連結與撤權後讀取。執行身分使用明確且最小的資源權限。重新執行須檢查目前政策，不得藉原有紀錄取得新增權限。機密值不得出現在持久化輸入、日誌、產物或瀏覽器。
- **MUST** 停用 Workflow 或封存 Repository 時阻止新的觸發，並保留依法可讀的歷史。執行中的 Attempt 如何終止、完成或保留，須由用例明確定義並驗收。
- **MUST NOT** 以通用 CRUD 取代觸發、取消與重跑，或以假執行結果冒充正式能力。

## 導覽與第一個驗收閉環

- **MUST** Actions 作為 Repository 頂層頁籤，沿用 GitHub 的 Workflow 篩選、Run 清單與 Run 詳情層級。詳情以穩定 Run ID 定位；有實際執行資料時，依 Attempt、Job 與 Step 呈現結果。Route 組裝 Repository 公開 UI，授權與狀態轉移由用例維護。
- **MUST** Actions 頁面僅列入公開目錄的工作流程；內部 Issue 關閉紀錄不出現在清單與直接詳情。內部訂閱者監聽 `issue.closed`。關閉交易保存來源事件及各訂閱者的待投遞紀錄。提交後 Actions 記錄 Run，Account 獨立判定個人成就。各訂閱者在同一交易提交副作用及確認投遞。失敗保留待投遞紀錄。Vercel Cron 每日重送，正式設定須提供 CRON_SECRET。其他觸發方式須另有操作契約。
- **MUST NOT** 在缺乏產品需求或正式執行能力時預建 YAML 相容層、Marketplace、自架 Runner 或任意程式執行能力。

[GitHub Actions 概念](https://docs.github.com/en/actions/get-started/understand-github-actions) · [手動執行 Workflow](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/manually-running-a-workflow) · [重新執行 Workflow 與 Job](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/re-running-workflows-and-jobs)
