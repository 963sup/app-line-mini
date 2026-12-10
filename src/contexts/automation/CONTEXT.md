# Automation

**設計候選 · 支援子域「業務流程自動化」。** 讓有權的流程管理者授權一條有限的觸發／條件／動作，讓跨 Repository 的重複工作可以查出為何執行、使用哪一版規則及實際結果。目標持有跨資源的流程版本、啟停及每次執行結果。流程管理者設定，事件來源發布事實，執行工作以受限資格調用目的用例，營運人員在原資格下查閱結果。

## 現行能力與證據

本域現階段保存設計文件。Repository Actions 的 Workflow 目錄、Run 讀取和用量仍依 [Repository Actions](../repository/domain/actions/README.md)，不是 Automation 的運行資料。Interaction 的個人每日摘要訂閱、游標與有效來源選取已有具名流程。Cron、工作租約及 LINE 投遞是現行可重用機制。[Actions 查詢](../repository/application/queries/actions/read-action-runs.ts) · [摘要用例](../interaction/application/commands/conversation/scheduled-digest.ts) · [排程驗收](../../../tests/integration/line-conversation.test.ts) · [事件重試](../../../tests/integration/retry-repository-events.test.ts)

## 邊界與交付

Workflow 的觸發授權只涵蓋具名動作及資源。Repository／Project、Schedule、Finance 等業務來源各自決定命令可否成立。Notification 管接收資格，Interaction 管通道能力，Analytics 可讀已授權的執行結果。沒有可靠新需求時，維持各既有具名工作原位。[Context Map](../domain-map.md#候選協作)

**啟動條件。** 有同一管理範圍中的實際跨庫規則需求，來源已有可識別的公開事實，目的端已有接受委派、可按意圖去重且可查結果的命令。需核定委派身分、跨庫授權與結果未確認的處理。第一個候選切片為「指定 Repository 的 Issue 關閉後，依來源關閉理由判斷，請求另一 Repository 建立一筆後續 Issue」。先核對目的操作是否具備前述契約，避免由設計假定已有權限或冪等。

**獨立驗收。** 同一事件兩次只成立一次執行與一次目的效果，停用、撤權、無關事件及跨作用域均無效果。模擬目的成功但回應遺失，重試可查回原結果。暫緩任意腳本、圖形編排、長交易、多步補償、遷移舊 Actions、通用 Cron 或規則引擎。

**拆分決定。** 流程定義與單次執行可先在候選設計中分開。啟動取決於具名目的命令能否核對同一委派意圖的結果。[0006](../../../docs/decisions/README.md#decision-0006)

**能力與事實邊界。** 跨資源流程負責受限委派、版本與單次執行結果。Repository Actions、Interaction 摘要及目的端命令沿用各自的責任。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)
