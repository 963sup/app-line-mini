# RPC Server Functions

RPC 是應用內具名傳輸入口，負責 `createServerFn`、輸入驗證、身分一致性及回應映射；來源用例透過 Bootstrap 執行。

## 目錄樹

```text
functions/
├── access/
├── account/
├── activity/
├── content/
├── contract/
├── conversation/
├── explore/
├── iam/
├── interaction/
├── notification/
├── points/
├── project/
├── repository/
├── rich-menu/
├── schedule/
└── tools/
```

| 位置                                                      | 責任                               |
| --------------------------------------------------------- | ---------------------------------- |
| `<context>/<capability>/*.functions.ts`                   | 來源具名 RPC                       |
| [access](access/)、[activity](activity/)、[tools](tools/) | 現行歷史或相容入口，依清冊定位來源 |
| [rich-menu](rich-menu/)                                   | 平台圖文選單接線                   |

新操作以 [Operation Scaffold](../../../scripts/operation/README.md) 定位來源 Contract、RPC 及測試；保留現有具名 ID 與相容入口。相同業務意圖的 HTTP／RPC 使用相同來源用例；實際 Principal 由伺服器取得，expectedSubject 僅檢查一致性。

[來源公開契約](../../contexts/README.md#公開入口) · [Bootstrap Operation](../../bootstrap/operations/README.md) · [Operation 清冊](../../../docs/development/operations.md) · `AGENTS.md`
