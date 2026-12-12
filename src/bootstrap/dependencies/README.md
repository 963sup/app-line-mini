# Dependency Composition

依賴提供者組合來源 Port、資料所有者 Adapter 和共享交易範圍，供 Bootstrap 的具名 Operation 使用。

## 目錄樹

```text
dependencies/
├── account/
├── content/
├── contract/
├── iam/
├── notification/
├── points/
├── project/
└── repository/
```

| 位置                                                                      | 責任                           |
| ------------------------------------------------------------------------- | ------------------------------ |
| [account](account/)、[iam](iam/)                                          | 帳戶及資格相關依賴             |
| [repository](repository/)、[project](project/)                            | 資源、治理、來源讀寫及跨域協作 |
| [content](content/)、[contract](contract/)、[notification](notification/) | 來源資料及事件消費依賴         |

具名 provider 可在當次交易組合多個所有者的 Port，具體持久化由 [Infrastructure Persistence](../../infrastructure/persistence/README.md) 承接。原有 firestore/ 路徑保留薄型 provider 接線，不持有 Firestore 集合或文件讀寫。集合所有權依來源清冊與架構驗證器。

生命週期：無狀態 SDK 可重用；Principal、交易 Scope 及請求狀態限當次執行。可重試交易回呼內不執行不可回滾的外部效果。

[Bootstrap](../README.md) · `AGENTS.md` · [Firebase 交易](../../infrastructure/integrations/firebase/README.md)
