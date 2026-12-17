# points / transaction · 積分交易 · README

[章程](../CONTEXT.md) · [領域模型](../model.md) · [操作與驗收](../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

`changePoints` 在核對當前操作資格、目標成員與發行計畫後，依交易 ID 分辨重送與新異動。[交易模型](points-transaction.ts)的 pointsReceiptIdentity 決定同一帳戶內的去重依據，持久化 Adapter 只將帳戶與該識別編成既有文件鍵。

- 已有交易？ （有）→ ID、發行者、持有人與意圖相符？；ID、發行者、持有人與意圖相符？ （否）→ conflict；ID、發行者、持有人與意圖相符？ （是）→ 沿用原交易。
- 已有交易？ （無）→ 缺少必要的財務意圖 ID？；缺少必要的財務意圖 ID？ （是）→ forbidden；缺少必要的財務意圖 ID？ （否）→ 帳戶與交易判定通過？。
- 帳戶與交易判定通過？ （否）→ conflict；帳戶與交易判定通過？ （是）→ 原子追加交易並更新餘額；原子追加交易並更新餘額 → 具管理權或本人持有？。
- 沿用原交易 → 具管理權或本人持有？；具管理權或本人持有？ （是）→ 回傳交易；具管理權或本人持有？ （否）→ 只回傳委派收據。

新發放若須受預算管控，就必須提供財務意圖 ID。委派收據只含交易 ID、異動點數、來源組織與時間。沖銷另讀原交易；計算與去重規則見[積分模型](../model.md)。

[交易判定](../../../../application/commands/financial/manage-points.ts) · [身分與預算條件](../../../../application/commands/financial/operate-points.ts) · [帳本讀寫埠](../../../../application/ports/out/financial/points-store.ts)

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

[純模型測試](../../../../tests/domain/financial/points/points.test.ts)核對去重識別、原交易、帳戶及餘額，整合測試以獨立編碼核對原有發放與沖銷文件鍵。

[操作與資格](../ports.md) · [模型](../model.md) · [流程](../../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

多次沖銷同一筆直接發放，均以原交易 ID 去重。首次合格沖銷只建立一筆反向交易，核對 reversalOf 與餘額。相同操作者原樣重送不再扣點，換操作者或意圖不視為成功重送。

[章程：適用對象與交付階段](../CONTEXT.md) · [責任邊界](#architecture) · [points-transaction.ts](points-transaction.ts) · [相關測試](../../../../../../../tests/integration/points-ledger.test.ts)
