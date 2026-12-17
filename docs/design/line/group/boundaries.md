# LINE 群組責任與驗收

Account 管理群組綁定，Content 管理對話證據，Repository Activity 管理打卡。群組收集與命令解析共查有效綁定，渠道能力不授予收集權。

責任依[章程](../../../../src/contexts/repository/CONTEXT.md)、[模型](../../../../src/contexts/repository/model.md)及 [Domain Map](../../../../src/contexts/domain-map.md) RG-01 至 RG-08。法則界定驗收，授權依來源契約。

## 模組與串接

Content 共用政策快照，依時區篩選獲授權的未結事項並限制每批入列量。

- `conversation` 管理政策、來源、候選、人工決策及版本。
- `confirmed-item` 從有效事項推導 Tools 視圖，維護已確認對話的日期與提醒。
- `daily-digest` 決定訂閱與排程，訂閱和游標歸政策世代。

Routes 接入 [Webhook](../../../../src/bootstrap/operations/line-messaging/line-webhook.server.ts)，Bootstrap 組裝用例、交易與 Adapter，保留各提交點。Infrastructure 處理 LINE 驗簽解析與 OpenAI 呼叫。Application 經具名 Port 取事實並協調，Domain 僅處理純規則。依消費者提供公開契約，避免通用分派器。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[明確命令] --> B[Account 解析身分，查在席、綁定、能力及事件時間]
    B -->|依現行來源授權選唯一目標| C[Repository 裁定，依既有收據對帳]
    D[對話] --> E[交易內核對綁定、政策及作者，保存授權來源]
    E -->|交易外下載及推論| F[提交前重驗世代、來源版本及撤權]
    F -->|人工確認後| G[推導事項]
    H[Repository 發布 IssueClosed] --> I[Repository 核對有效綁定與來源資格，決定派送]
    I --> J[LINE Adapter 投遞]
```

[群組交互交易](interaction.md) · [來源政策](message-policy.md) · [對話交易](../conversation/architecture.md) · [Repository 通知](../../../../src/contexts/repository/CONTEXT.md)。群組通知與對話私訊摘要各守原契約。

**已接線的待辦移交**。政策審核者[確認待辦候選](../../../../src/contexts/repository/application/commands/conversation/prepare-conversation-operation.ts)時，Conversation 核對版本及證據，經 [Bootstrap](../../../../src/bootstrap/operations/line-messaging/conversation-tools.server.ts) 呼叫 Project 具名操作。Project 裁定任務採納，與對話確認同交易。新增類型須核定兩端契約。

## 八項公理的適用方式

| 編號          | 約束                                                                                                           | 統一治理               |
| ------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------- |
| A1 唯一所有權 | 每項事實只有一個權威寫入者。轉移時同步交接契約、清冊與重建責任，投影不可反寫來源。                             | RG-01、02              |
| A2 信任邊界   | 分別驗證傳輸、Actor、資源、Action 與來源意圖。IAM 提供資格決策，來源決定操作和揭露。                           | RG-03                  |
| A3 綁定有效性 | 需要有效綁定時比對群組、完整資源種類與 ID、Owner、歸屬世代、啟用及在席。解除、移轉、重建和離群需處理延遲效果。 | RG-01、04、05          |
| A4 最小能力   | 通知、簽到、文字、附件、媒體問答與正式寫入分別查核。禁止從群組成員資格推導資源權。                             | RG-03、04              |
| A5 證據有效性 | 撤回、到期或撤權後重查依賴的衍生結果。其他域已接管的事實依移交契約處理，不連帶刪除。                           | RG-05、06              |
| A6 人工決策   | 模型可提出候選與摘要。要求人工判定的事項只有合格審核者能決定。明示命令沿用各來源操作。                         | RG-02、03、06          |
| A7 重送安全   | 相同有效意圖至多新增一次業務效果。識別衝突拒絕，重讀另驗資格。區分已提交、拒絕及結果未明。                     | RG-06、07              |
| A8 平台邊界   | 平台細節由 Adapter 封裝。只有語意相同才重用模型，保留必要的渠道識別和來源限制。外部呼叫留在重試交易外。        | RG-08、根層 Dependency |

## 五組候選 Oracle 與 32 條驗收法則

依 [Oracles 探索方法](../../../development/workflow/codex.md#tanstack-oracles)從來源契約建立獨立預期，用相同輸入比較移交前後的結果、狀態、收據與副作用。純函式只驗局部決策，交易與重送須走正式入口。候選法則數不是測試覆蓋或通過率；實際結果另查驗收。

### B — 綁定生命週期（P0）

依[綁定模型](../../../../src/contexts/iam/domain/group-binding/group-binding.ts)與[時間案例](../../../../src/contexts/iam/tests/domain/group-binding/group-time.test.ts)。

- B01 停用或離群後，延遲事件無法使用原綁定新增操作。
- B02 移轉給另一 Owner 後，舊配對失效。
- B03 同 Owner、同資源 ID 重建後，舊歸屬世代失效。
- B04 需唯一目標時，零個或多個合格目標均不得任選執行。
- B05 用同一查核憑據並發綁定兩個合格資源，僅一筆成功。重讀兩端綁定和消費狀態，敗方重試仍須拒絕。
- B06 查核年齡以毫秒計，0 和 599999 有效，負值和 600000 起拒絕。

### I — 渠道能力與交互（P0）

依[能力窗口](../../../../src/contexts/iam/domain/group-binding/active-line-capability.ts)與[群組驗收](../../../../tests/integration/line-group-interaction.test.ts)。

- I01 缺少所需能力時拒絕。
- I02 事件時間需同時達到綁定及能力生效點。兩者交換先後測試，較晚者前一毫秒拒絕，等值通過時間查核。
- I03 三個時間任一為 NaN 或正負無限值均拒絕。
- I04 同 destination 與 event ID 的合法重送，包括成功後回應中斷，不能重複執行。
- I05 單獨開啟 issue-closed 不授予 check-in-out，反向亦同。
- I06 重試不得改寫已提交的成功決策。離群或撤權後不得據此重獲操作或讀取權。

### C — 對話證據（P0）

依[來源與重送驗收](../../../../tests/integration/line-conversation.test.ts)。

- C01 未授權文字不得成為可用來源。
- C02 政策換代後，舊工作不得修改或停用新政策。
- C03 任一必要來源收回後，不得以原證據確認候選。
- C04 先啟動推論、再撤回、最後回寫，舊輸出不能復活來源。
- C05 存在待解析證據時，不得繞過候選審核限制。
- C06 只有文字授權時，不得推導附件下載或媒體解析權。
- C07 模型重述或取消候選不得覆寫人工終態。

### D — 候選決策（P0）

依[審核函式](../../../../src/contexts/repository/domain/conversation/review-candidates.ts)。固定同一候選，分別改變政策、修訂及證據。

- D01 在政策、版本、證據與權限仍有效時，重送同一終態回傳成功，無第二次寫入。
- D02 同一合格審核者對同版本待辦候選並發確認與拒絕，至多一個終態成立，另一方衝突。重讀候選與 Project 任務，確認成功後重送只保留一筆任務，拒絕先成立則不建立任務。非政策指定者不得改變決策。
- D03 舊版本不能覆蓋新版本，必須重讀。
- D04 合法編輯遞增候選修訂並維持待審。缺少必要欄位不得提交。
- D05 缺少有效支持來源時，即使先前已確認，重送確認也不得回傳新的有效確認。
- D06 舊政策 ID 不得修改目前候選。
- D07 無效或衝突請求不得留下業務寫入或成功事件。合法的人工拒絕本身是應保存的決策。

### G — 摘要與派送（P1）

依[摘要選取](../../../../src/contexts/repository/domain/daily-digest/digest-items.ts)與[政策及投遞契約](../conversation/architecture.md)。

- G01 依政策 ID 與 UTC 時段辨認排程工作，原子推進游標。訂閱版本另供資格檢查，不能據換版重建同槽工作。
- G02 取消、撤權或租約失效在派送前查核時可見，阻止尚未送出的工作。
- G03 提交前重讀合格來源，排除失效證據。
- G04 排除已完成事項，包含完成時間為 0 的情形。行程限當日，待辦和提醒納入無日期、當日及逾期項目。
- G05 UTC 時段識別固定，依現行政策時區選日，未設定採 UTC。以 2026-12-14T16:00Z 驗證台北已是次日。
- G06 供應商接受後本地中斷，在有效窗口內以同一 retry key 和固定請求重試，核對接受識別。逾窗依契約失效，不能承諾跨系統恰好一次或追回已接受內容。

## 衝突處理與相容性

| 易混淆的設計            | 採納條件                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 同一 Context 與共同交易 | 僅共同不變量要求共同提交。保留各聚合、交互收據、政策快照和外部接受邊界。                                            |
| 內部呼叫與公開契約      | Application 協調綁定與政策查核，在同一交易內取得有效狀態。各模組只更新自己負責的事實。Repository 保留具名讀取契約。 |
| 接入平台與取得授權      | 無具體用例不新增連接管理、通用分派或平台模組。候選移交不登記為現行直接依賴。                                        |
| 既有結果與現行資格      | 已提交效果保持唯一，重讀及新效果依現行資格。D01 不能覆蓋 D05、D06，I04 不能覆蓋 B01。                               |

[群組綁定](../../../../src/contexts/iam/contracts/operations/group-binding/manage-group-binding.contract.ts)與[摘要訂閱](../../../../src/contexts/repository/contracts/operations/digest-subscription/digest-subscription.contract.ts)保留八個既有操作 ID。新操作依來源使用 `account` 或 `content` 前綴。HTTP 路徑、Webhook、集合與文件鍵、政策世代、綁定修訂及事件識別維持原契約，不需資料搬遷或雙寫。

變更時依[現行架構](../../../development/architecture.md)核對消費者與來源責任，以獨立模型和故障注入檢查規則。交易、並發、重送及拒絕後重讀使用 Emulator，真實平台送達另驗。

## 根集合與移交條件

[Account 登記](../../../../src/contexts/iam/firestore-collections.json)、[Content 登記](../../../../src/contexts/repository/firestore-collections.json)與 [Repository 登記](../../../../src/contexts/repository/firestore-collections.json)各自對應唯一寫入方。移交不變更集合、文件 ID 或 HTTP 契約。

| 集合                                               | 目前責任               | 移交或回歸驗收                                                                     |
| -------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------- |
| `lineGroupInteractions`                            | Repository Activity    | destination 與 event ID 沿用原雜湊。舊收據、並行重送與回覆寫入失敗均不得重複打卡。 |
| `lineGroupBindings`、`lineGroupBindingChanges`     | Account 綁定設定       | 設定與異動追蹤同交易。核對打卡、通知及對話的共用讀取。                             |
| `lineGroupLookups`、`lineGroupDepartures`          | Account 群組查核       | 憑據一次性及十分鐘期限、離群後舊事件失效，須與綁定一併驗收。                       |
| `lineConversations`、`lineConversationRevocations` | Content 對話政策及證據 | 同一交易重驗授權、政策世代、來源版本、撤回與摘要再驗證。                           |
| `scheduleCalendarEntries`                          | Content 已確認事項     | 僅接受已確認的對話來源，改期、提醒完成及撤回須核對版本。                           |
