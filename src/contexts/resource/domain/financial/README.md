# Finance 開發導覽

Resource.Financial 是預算、財務意圖、費用核銷、Points 計畫與帳本的唯一來源；既有 Finance 與 Points Operation ID 僅作相容名稱。模型、用例、契約與集合所有權皆歸 Resource，交易 Adapter 保留原有資料路徑。

## 路徑責任總覽

核准、預算消耗及必要的積分交易依來源契約共同成立；試算不是實付。

<a id="financial-overview"></a>

[Resource 唯一總覽](../../README.md#diagram-overview)

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

Resource.Information 固定收據版次 → Finance 個人費用草稿、申報與人工核銷；Finance 預算、請款、獎勵與簽退審核 → Points 唯一帳本；群聊報帳 → 不成立核銷或結算；外部付款 → 本域未實現。

## 程式安置

- 申報與核銷查 `expense-claim`。確認原幣金額及申報時固定的收據版次。
- 調整預算、撥配、消耗與扣回查 [Budget](budget.ts)。[簽退事件](../../application/event-handlers/financial/receive-checkout.ts)只建立待審意圖。審批查 [Disbursement](../../application/commands/financial/operate-disbursement.ts)，涉及積分餘額時追到 Points 的交易回執。

## 公開入口

[公開契約](../../contracts/) · [操作與驗收](ports.md) · [費用草稿、固定收據與人工審核](../../../../../tests/integration/context-activation.test.ts)。

## 依驗收目標選模組

- [budget](budget/README.md) — 核對預算世代、撥配及可用額度。
- [disbursement](disbursement/README.md) — 核對請款、簽退審核與積分交易。
- [expense-claim](expense-claim/README.md) — 檢查待補證據草稿能否進入核准。

<a id="architecture"></a>

## 架構與責任

### 責任邊界

[章程](governance.md) · [領域地圖](../../../domain-map.md)

### 領域模組

- [費用核銷](expense-claim/README.md)
- [預算](budget/README.md)
- [撥款意圖](disbursement/README.md)

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

核對人工核銷的授權與證據範圍。

[交付階段](governance.md) · [操作與資格](ports.md) · [判定依據](model.md) · [共用流程](../../../README.md#變更與驗收流程) · [責任邊界](#architecture)

#### 分別核對核准與實付的證據

查核費用案件 → 以核決紀錄確認核准；查核費用案件 → 以付款證據確認實付；以核決紀錄確認核准 （僅有核准）→ 實付仍待查證。

### 對照案例

核銷人 （申請本人）→ 禁止自核；核銷人 （同組織另一位合格直接 Owner）→ 獨立審核；獨立審核 → 重讀原幣、金額及收據版次不變；獨立審核 （核准）→ 無法據此證明實付，實付證據與結算責任待核定。

[章程](governance.md) · [expense-claim.ts](expense-claim.ts) · [相關測試](../../../../../tests/integration/context-activation.test.ts)

## 施工順序

分別核對核准與實付的證據。

## 待核對

- [ ] 分別核對核准與實付的證據，附操作與測試路徑。
