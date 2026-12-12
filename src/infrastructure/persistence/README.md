# Persistence Adapters

依資料所有者安置持久化技術實作。各 Context 的 Port、集合清冊及業務不變量決定可操作的資料範圍；技術交易由 Firebase 承接，跨域協作由 Bootstrap 組裝。

## 目錄樹

```text
persistence/
├── account/
├── automation/
├── content/
├── contract/
├── conversation/
├── finance/
├── firestore/
├── iam/
├── interaction/
├── knowledge/
├── notification/
├── points/
├── project/
├── repository/
└── schedule/
```

| 位置                                                                                   | 責任                              |
| -------------------------------------------------------------------------------------- | --------------------------------- |
| `<context>/firestore/`                                                                 | 來源 Context 的 Firestore Adapter |
| [firestore/owner-generation-page.server.ts](firestore/owner-generation-page.server.ts) | 具名共用分頁機制                  |
| [interaction](interaction/)                                                            | 群組綁定持久化                    |
| [repository](repository/)                                                              | Repository 來源持久化             |

從 [Context 索引](../../contexts/README.md) 定位來源 `firestore-collections.json` 和 `contracts/persistence.ts`（存在時），再由 [Bootstrap 依賴提供者](../../bootstrap/dependencies/README.md) 查交易與消費者。資料讀寫實作歸本目錄；Bootstrap 的 provider 僅注入具名來源能力、用例與交易範圍。所有 Firestore 集合及文件讀寫遵循來源清冊與架構檢查。

技術共用只承擔相同的交易、分頁或資料轉換語意，不共用業務授權及狀態轉移。

`AGENTS.md` · [Firebase 跨域原子性](../integrations/firebase/README.md) · [整合驗收](../../../tests/integration/README.md)
