# Points 開發導覽

## 路徑責任總覽

同計畫內依版本及不可變交易核對餘額；費用治理屬 Finance。

<a id="financial-overview"></a>

[Resource 唯一總覽](../../../README.md#diagram-overview)

[現行架構 · 領域模組的開發基線](../../../../../../docs/development/architecture.md#領域模組的開發基線)

企業統一發行 （委派發放）→ 組織；組織 → 內部獎勵積分；內部獎勵積分 → 不代表貨幣或薪資。

[章程](CONTEXT.md) · [操作與驗收](ports.md)

## 程式安置

- 發行資格查 `program` 的發行者與 `authorization` 的組織歸附世代。
- 餘額和序號由 `account` 持有。發放、扣除與完整沖銷由 `transaction` 記錄。
- 帳本讀寫位於 `application/` 下的 `queries/ledger` 與 `commands/ledger`。跨域依賴由 `ports/out/ledger` 定義，RPC、組裝及持久化契約集中於 `contracts/`。

[Finance 財務治理](../governance.md) 以根預算啟用發放治理，使用 Points 具名同作用域交易及來源回執；不建立第二帳本。

## 依驗收目標選模組

- [account](account/README.md) — 以帳本重算沖銷後餘額。
- [authorization](authorization/README.md) — 核對跨計畫的操作資格。
- [program](program/README.md) — 核對不同計畫的適用範圍。
- [transaction](transaction/README.md) — 重送沖銷請求時核對原交易及餘額。

<a id="architecture"></a>

## 架構與責任

### 責任邊界

[章程](CONTEXT.md) · [領域地圖](../../../../domain-map.md)

### 領域模組

- [積分計畫](program/README.md)
- [積分授權](authorization/README.md)
- [積分帳戶](account/README.md)
- [積分交易](transaction/README.md)

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

- 核對者 → 計畫交易：依企業計畫與 UID 查交易
- 計畫交易 → 核對者：版本順序與各筆交易後餘額
- 核對者 → 成員帳戶：讀取同一計畫的帳戶
- 成員帳戶 → 核對者：目前版本與餘額
- 註（核對者）：同版核對，跨計畫分帳

[交付階段](CONTEXT.md) · [操作與資格](ports.md) · [判定依據](model.md) · [共用流程](../../../../README.md#變更與驗收流程) · [責任邊界](#architecture)

### 對照案例

同一 UID 在 E1 與 E2 各有餘額 → 交易來源；交易來源 （Finance）→ 回原入口處理；交易來源 （E1 可沖銷的直接發放）→ 完整沖銷；完整沖銷 （同操作者同意圖重送）→ E1 只抵消一次；完整沖銷 → E2 不變。

[章程](CONTEXT.md) · [points-transaction.ts](transaction/points-transaction.ts) · [相關測試](../../../../../../tests/integration/points-ledger.test.ts)

## 施工順序

按計畫核對帳戶餘額與交易紀錄。

## 待核對

- [ ] 按計畫核對帳戶餘額與交易紀錄，附操作與測試路徑。
