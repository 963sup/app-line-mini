# 0011 Repository Actions 最小可執行 Workflow

**決策日期與來源：** 2026-12-12，使用者明確要求不再以原待決內容阻擋 Actions，改以 GitHub 語意進行最小實施。此決策解除原待決的實施阻礙；不擴張原有 IAM 權限。

**本次實施選擇：** Snapshot inventory，固定 Branch HEAD 的 Commit，讀取實際 Data snapshot，產生包含 Commit ID、文件數與字元數的 inventory.json。這是實際的受限資料工作，不是虛構結果、Check、Release 或任意程式執行。

- Workflow 由 Repository 持有，版本固定為 1。Owner 啟用或停用；具 Write 能力的 Actor 可手動觸發、取消排隊或重跑。
- 每次觸發以具名操作原子保存 Run、第一個排隊 Attempt、請求收據與待執行工作。重送不建立第二個 Run；重跑在同一 Run 新增 Attempt，固定原 Commit。
- 執行使用原觸發人及本次要求人當前的來源讀寫授權，重查 Owner 世代、封存及啟用狀態。撤權或封存停止排隊工作。
- 唯一 Job/Step 為具界限的來源快照查閱與清冊生成，沒有跨域副作用。原生交易同時保存完成結果、時間、固定產物及移除待執行項。取消與執行競爭由交易裁定；已完成不得改寫為取消。
- 不持久化虛構的 running 階段；目前只有 queued/completed，終態 success/failure/cancelled。既有可靠事件重送入口承接未完成工作。內部 Issue 關閉訂閱及其投遞觀測仍獨立。
- 以公開 Workflow 與 Run 讀取政策顯示明細、各 Attempt、實際 log 與 artifact。尚不包含 YAML 編譯器、Runner、任意腳本、外部執行或多 Job DAG。

[來源領域契約](../../../src/contexts/repository/domain/actions/README.md) · [操作及驗收](../../../src/contexts/repository/ports.md) · [決策索引](../README.md)

## 原待決記錄（歷史）

# 0011 哪個 Workflow 可開放手動執行？

**現行做法**　現行可查閱授權範圍內的 Run 與用量；可見流程由 Repository 的目錄決定。

**待決事項**　選定第一個手動 Workflow、必要輸入、允許的副作用，以及各步驟的業務取消條件。

**定案依據**　請流程擁有者描述一次人工執行、一次失敗重跑及中途失權，確認每個結果可由誰查閱。

## 裁決案例：手動執行一次具名流程

請先指名一個 Workflow，再列出啟用者、觸發者及實際執行身分。以一筆 Run 說明排隊時取消、執行中撤權、失敗後重跑三種結果：何時停止後續步驟、已產生的效果如何呈現、誰能查閱原 Run 與重跑結果？

## 由 Workflow 歸屬、角色與執行資格推導

Repository 持有庫內 Workflow 與 Run。依 GitHub 的手動執行模型，只對明示開放手動觸發的具名 Workflow 評估操作者的 Repository Write 及該流程政策。配置、啟停與取消／重跑分別要求來源用例具名資格。觸發者身分、執行身分及每一步對目的資源的 Permission 分開記錄；授權與流程版本在提交及後續執行重查。現行目錄沒有使用者可手動觸發的 Workflow。產品只需確認第一條實際流程、可用輸入與副作用，取消時已完成的效果須能重讀。[GitHub 手動執行](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) · [現行目錄](../../../src/contexts/repository/contracts/index.ts)

[來源章程](../../../src/contexts/repository/CONTEXT.md) · [操作與驗收](../../../src/contexts/repository/ports.md) · [決策索引](../README.md)
