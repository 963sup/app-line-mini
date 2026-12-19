# Resource · 領域模型

## 能力與一致性邊界

| 能力                           | 模型依據               | 不變量與驗收條件                              |
| ------------------------------ | ---------------------- | --------------------------------------------- |
| [Human](domain/human/model.md) | 人力、期間及承諾       | 配置尚待獨立容量來源，出勤另由 Workforce 管理 |
| Financial 支用                 | 預算世代、意圖及帳本   | 必要扣抵與發放共同成立，建議值不構成給付      |
| Physical 清冊                  | 物品與持有量           | 移交保留所有權，預約屬候選                    |
| Information 引用               | 檔案與固定版次         | 版本固定仍須查讀權                            |
| Intangible 推論                | 已用量、最大預留與額度 | 超額拒絕，結果不明保留預留                    |

以下依[章程](CONTEXT.md)區分來源與衍生結果。驗證時固定身分及版本，分別比較成功、拒絕和重送後的狀態。

## 營運投入

依[章程](CONTEXT.md)辨識來源，再用五個問題分析一次作業。表內含候選概念，交付範圍見[產品成果](PRD.md#五類資源的產品成果)。

| 問題                        | [Human](../workforce/domain/attendance/model.md) | [Financial](domain/financial/model.md) | [Physical](domain/physical/model.md) | [Information](domain/information/model.md) | [Intangible](domain/intangible/model.md) |
| --------------------------- | ------------------------------------------------ | -------------------------------------- | ------------------------------------ | ------------------------------------------ | ---------------------------------------- |
| Demand 需要什麼？           | 角色、技能、人數、時段                           | 用途與金額                             | 規格、數量、空間                     | 適用內容與版次                             | 群聊問答與摘要                           |
| Availability 現在可用多少？ | 合格人員與剩餘人時                               | 可用額度                               | 庫存、設備狀態與時段                 | 可存取且仍有效的版本                       | 有效授權與剩餘額度                       |
| Commitment 已承諾什麼？     | 指派與排班                                       | 撥配或預留                             | 預約                                 | 指定引用版次，通常不排他                   | 收集政策及訂閱                           |
| Usage 實際用了什麼？        | 作業參與                                         | 支出                                   | 領用、耗用                           | 讀取、引用                                 | 模型推論                                 |
| Evidence 如何驗證結果？     | 參與紀錄、核定工時                               | 裁決、交易紀錄                         | 移交、歸還或扣庫紀錄                 | 來源、版次與產出                           | 來源引用與審核紀錄                       |

逐項確認識別、適用資格、容量單位、治理責任與結果。各來源的所有權、生命週期與一致性邊界不同，五類模型各自定義規則，不共用 Resource 聚合或基底類別。

## 共用設備預約

候選流程。

Repository 為作業提出預約 → 資源來源核對資格與時段；資源來源核對資格與時段 （可承諾）→ 保存預約；資源來源核對資格與時段 （無法承諾）→ 回傳拒絕或衝突；保存預約 → Repository 關聯預約識別。

排他設備的時段衝突與預約成立由設備來源在同一一致性邊界判定。設備、作業與預約各有獨立識別。[清冊領用與歸還](domain/physical/model.md#物品與異動)獨立於預約。

## 人力與簽到

[Human](domain/human/model.md) 保留人力容量分類，尚無獨立配置承諾。技師本人以 Actor 身分對一次作業提出簽到或簽退。接受後由 [Workforce](../workforce/model.md) 維護場次與觀測事實。人力占用、工時核定與發放資格依各自規則判定。本人通知意圖須綁定該次操作者與歸屬世代，[重送](ports.md#human-參與配對)不新增事件。

群組打卡由 [Workforce](../workforce/application/ports/out/participation/group-check-in.ts) 定義來源 Port，只讀資源、歸屬、在席及打卡生效窗口。多個合格目標時拒絕自動選擇。

<a id="intangible--群聊模型"></a>
<a id="群組與政策作用域"></a>
<a id="交談證據與後續效果"></a>
<a id="已確認的日期與提醒"></a>
<a id="交談快照內的模組邊界"></a>

[Channel · 群聊模型](../../communication/channel/model.md)

## 操作判定與驗收案例

<a id="human-最小模型"></a>

<a id="minimal-human-model"></a>
<a id="first-version-operation-policies"></a>

[Minimal Human Model · workforce](../workforce/model.md)

### Information Inventory and Fixed References

- **MUST** query according to trusted identity and current source permissions first. Readable empty repositories return empty inventories; lack of permission retains the source's invisible result.
- **MUST** project file identifier, title, current revision identifier, and revision number from Resource.Information file, sorted by title then file identifier. The inventory contains neither body content, object paths, nor authorization snapshots.
- **MUST** verify source, scope, asset, and revision for fixed references. Reject incorrect repository, incorrect file, missing revision, and revocation; do not substitute the latest revision.
- **MUST** retain relationship ownership in Issue, verifying operation, source permissions, ownership generation, and specified revision in the same write transaction. Revalidate according to current source policy after transfer; historical references grant no new permissions.
- **MUST NOT** change operation identifiers or data shapes of existing File lists, history, downloads, or Issue evidence.

<a id="spec-財務容量與交易證據"></a>

<a id="財務容量與交易證據"></a>

### Financial Capacity and Transaction Evidence

- **MUST** calculate available points as nonnegative safe integers under the same budget identifier and generation. Capacity must not be negative after deducting unreclaimed child allocations and direct consumption; previously consumed child amounts are not deducted again from the parent.
- **MUST** project only budget scope, two generations, version, capacity, allocation, direct consumption, and available quota in the capacity summary. Finance separately authorizes current and historical rates.
- **MUST** have Points verify current eligibility, issuer, and holder within the original transaction, then check transaction ID, source organization, and financial intent. Named reconciliation receipts disclose only transaction identifiers, types, deltas, and original transaction references.
- **MUST** check issuance identifiers, positive safe integer amounts, and direction. Reversal requires a different identifier, equal opposite delta, and correct original transaction reference. Unauthorized or absent receipts retain forbidden; contradictory evidence returns mismatch.
- **MUST NOT** adjust budget and ledger write boundaries, authorization, retries, reversal restoration, or original-currency settlement policy. Financial does not introduce ledgers or cross-domain writes.

**Current · resource** — Keep entity identity, value equality and aggregate versions intact during path changes. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
