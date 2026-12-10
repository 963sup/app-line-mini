# 0011 哪個 Workflow 可開放手動執行？

**現行做法**　現行可查閱授權範圍內的 Run 與用量；可見流程由 Repository 的目錄決定。

**待決事項**　選定第一個手動 Workflow、必要輸入、允許的副作用，以及各步驟的業務取消條件。

**定案依據**　請流程擁有者描述一次人工執行、一次失敗重跑及中途失權，確認每個結果可由誰查閱。

## 裁決案例：手動執行一次具名流程

請先指名一個 Workflow，再列出啟用者、觸發者及實際執行身分。以一筆 Run 說明排隊時取消、執行中撤權、失敗後重跑三種結果：何時停止後續步驟、已產生的效果如何呈現、誰能查閱原 Run 與重跑結果？

## 由 Workflow 歸屬、角色與執行資格推導

Repository 持有庫內 Workflow 與 Run。依 GitHub 的手動執行模型，只對明示開放手動觸發的具名 Workflow 評估操作者的 Repository Write 及該流程政策。配置、啟停與取消／重跑分別要求來源用例具名資格。觸發者身分、執行身分及每一步對目的資源的 Permission 分開記錄；授權與流程版本在提交及後續執行重查。現行目錄沒有使用者可手動觸發的 Workflow。產品只需確認第一條實際流程、可用輸入與副作用，取消時已完成的效果須能重讀。[GitHub 手動執行](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) · [現行目錄](../../../src/contexts/repository/contracts/index.ts)

[來源章程](../../../src/contexts/repository/CONTEXT.md) · [操作與驗收](../../../src/contexts/repository/ports.md) · [決策索引](../README.md)
