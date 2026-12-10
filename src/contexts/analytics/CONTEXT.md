# Analytics

**設計候選 · 支援子域「業務度量與解釋」。** 讓管理者可以回答有範圍、有時間與可重算口徑的業務問題。目標所有權為跨事實的指標口徑、版本、聚合結果與新鮮度；來源 Context 持續擁有事實。口徑負責人定義問題，分析讀者只讀具資格的範圍。

## 現行能力與證據

Repository Actions 有自己的用量查詢與輸出契約。群聊抽取的合成測例和供應商用量診斷屬驗收與運行觀測。報帳目前讀 Interaction 投影，費用事實和法定口徑不能從 Actions 用量或合成模型測例推得。[Actions 用量用例](../../bootstrap/operations/repository/actions/read-actions-usage.server.ts) · [用量契約測試](../repository/tests/contracts/actions/read-actions-usage.test.ts) · [群聊工具](../../app/features/interaction/conversation/conversation-tools.tsx) · [來源提取決策](../../../docs/design/groupscribe-capability-extraction.md#能力逐項判定)

## 邊界與交付

現行 Repository、Project、Contract 等來源各自擁有命令、原始狀態及原生統計，IAM 裁定讀權。候選 Analytics 的目標責任僅為跨來源的定義與衍生結果；候選 Finance 若獲核准並交付，按幣別對帳的小計仍屬其自身業務語意。Explore 預設仍是依授權搜尋；搜尋命中數不自動成為產品指標。[Context Map](../domain-map.md#候選協作)

**啟動條件。** 先查 Repository 的有效關閉與重開來源、Project 收錄及解除的有效期間、可授權的時間窗口與分頁覆蓋。查證可回答的問題後由報表使用者定義口徑與受眾，再啟動單 Project 的具名指標切片。[來源證據與缺口](../../../docs/decisions/README.md#decision-0007)

**獨立驗收。** 用合成基準涵蓋重複來源、跨週、重新開啟、資料缺口及不可讀 Issue。回傳口徑版本、時間窗與資料截至時間。缺頁或查詢失敗顯示不完整，禁止以零筆代替。暫緩任意自助指標、歷史重建、向量庫與新分析倉儲。歷史收錄時間可否取得、週界時區及基準受眾待核定。

**拆分決定。** 第一個候選模組只負責具名指標的計算與覆蓋說明；Repository 的 Pulse、Contribution 和 Actions 用量繼續各按來源口徑查詢。[0007](../../../docs/decisions/README.md#decision-0007)

**能力與事實邊界。** 候選 Analytics 定義跨來源度量口徑及覆蓋意義；來源 Context 保有狀態、授權與原有的同域統計。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)
