# Knowledge

**設計候選 · 核心子域「可驗證的知識策展」。** 讓團隊從零散證據整理出可重讀的主張，知道誰驗證、適用到何時、何時需撤下或重核。目標所有權為策展條目、驗證決定、知識分類與關係、發布版本。作者整理，審閱者核對來源，發布者決定可見範圍，讀者依授權查閱。

## 現行能力與證據

Repository Wiki 擁有頁面、slug 與修訂。Account Gist 是帳戶來源。Interaction 摘要、公告投影、引文回答都依短期證據，Explore 提供依授權的資源搜尋。這些可以是候選來源或查閱入口。現有頁面修改、群聊確認及搜尋都沒有共用的驗證／發布型錄。[Wiki 修訂驗收](../repository/tests/integration/wiki/revise-wiki.test.ts) · [Account](../account/CONTEXT.md) · [問答契約建樣](../../../tests/contract/conversation-answer.test.ts) · [Explore 查詢](../explore/application/queries/search/search-resources.ts)

## 邊界與交付

來源 Conversation 與 Repository、Content 提供可授權及可失效的證據。Contract 的履約判斷或 Project 的決策仍回其來源。Knowledge 擁有整理、驗證及發布的意圖與結果。Finance 可提供已允許的摘要，初版無依賴。Explore 可以顯示獲授權的發布結果，維護搜尋與發現語意；Notification 只在有明確訂閱旅程時接發布事件。[Context Map](../domain-map.md#候選協作)

**啟動條件。** 有一類需要反覆查閱、有證據易失效的真實主張，需要獨立於 Wiki 修訂的核對與發布責任。核定讀者、來源可見性與更正流程。最小切片為單 Repository 的一條決策說明，附一份可讀的固定版本證據，經驗證及發布後以詳情讀取，可撤回。不切換現有公告、個人筆記或 Wiki 的資料路徑。

**獨立驗收。** 草稿、驗證及發布各需正確身分及版本。來源哪怕只有一份失效，需阻止發布、失效讀取與搜尋結果。修訂後重新驗證。保留必要的審核結果而不再顯示撤銷來源。暫緩知識圖譜、統一全庫分類、向量索引、跨庫曝光及個人筆記。知識驗證有效期限、關係／分類治理與發布例外待產品核定。

**拆分決定。** 只有受控受眾需要對固定主張作驗證、發布及撤回，才啟動策展模組。Wiki 編輯與群聊問答仍使用原來源用例。[0004](../../../docs/decisions/README.md#decision-0004)

**能力與事實邊界。** 候選 Knowledge 管理固定主張的驗證、受眾發布及停止披露。Wiki、群聊、File 仍各自持有來源版本。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)
