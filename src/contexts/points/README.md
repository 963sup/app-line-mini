# Points 開發導覽

企業統一發行、組織委派發放的內部獎勵積分，不代表貨幣或薪資。從 [章程](CONTEXT.md)、[詞彙](language.md)、[模型](model.md)、[操作與驗收](ports.md) 進入來源規格。Firestore 根集合依 [清冊](firestore-collections.json)。

## 目錄樹

```text
points/
├── application/
├── contracts/
├── domain/
└── tests/
```

| 位置                         | 責任                                  |
| ---------------------------- | ------------------------------------- |
| domain/program               | 企業發行計畫與歷史發行者識別          |
| domain/authorization         | 組織發放授權與歸附世代                |
| domain/account               | 餘額與序號                            |
| domain/transaction           | 發放、扣除、完整沖銷                  |
| application/commands/ledger  | 具名用例與共同交易編排                |
| application/ports/out/ledger | 消費方帳本及 Account/IAM 所需能力契約 |
| application/queries/ledger   | 授權查詢                              |
| contracts/operations/points  | RPC 輸入輸出                          |
| contracts/application.ts     | Bootstrap 公開入口                    |
| contracts/persistence.ts     | 出站 Port 與資料協定                  |

Finance 的 [Points First 預算候選](../finance/CONTEXT.md#points-first-預算操作候選版本) 不建立或變更積分帳本。
