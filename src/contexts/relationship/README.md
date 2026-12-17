# Relationship

## 關係模型與來源責任

圖中實線為語意分類，來源關係為具名事實供應；不表示通用授權繼承或資料集合。Account 持有名冊及治理寫入；IAM 持有邀請核銷；Repository 持有角色、指派與協作來源事實。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Account["Account · 名冊、Owner、Team、歸附"]
    IAM["IAM · 邀請核銷及資格用例"]
    Repo["Repository · 角色、Issue 與協作"]
    R["Relationship · 無 I/O 純模型"]
    Account -->|使用契約| R
    IAM -->|使用契約| R
    Repo -->|使用契約| R
    R --> M["Membership"]
    R --> O["Ownership"]
    R --> C["Collaboration"]
    R --> A["Access"]
    R --> Role["Role"]
    R --> P["Permission"]
    R --> F["Affiliation"]
    R --> I["Invitation"]
    R --> Assign["Assignment"]
    R --> H["Hierarchy"]
    M -.-> P
    O -.-> P
    Role -.-> P
    H -.-> P
```

來源 ID、版本、Team 世代及當前資格須重驗；純模型不能提交交易。模型及不變量見 [model.md](model.md)，源端責任見 [CONTEXT.md](CONTEXT.md)，具名契約見 [ports.md](ports.md)。

[章程](CONTEXT.md) · [通用語言](language.md) · [領域模型](model.md) · [公開契約](ports.md) · [純模型模組](domain/relationship/README.md) · [架構](#architecture) · [驗收規格](#spec)

<a id="architecture"></a>

## 架構與責任

### Repository 權限決策

以 [effectiveRepositoryPermission](domain/relationship/permission.ts)、[Owner namespace](domain/relationship/access-owner.ts) 及 [Membership](domain/relationship/membership.ts) 為實作依據。以下分支是純模型的判定語意，不代表新的 I/O 或交易順序。個人 Owner 的管理資格獨立；組織派生授權須使用與目標 ID 相符的組織快照。團隊授權核對有效成員與 incarnation，合法祖先只提供庫角色，不提供祖先成員資格。

<a id="architecture-case-scoped-permission"></a>

- 僅當目標為組織且 Account 快照 ID 相符，當前有效成員才能貢獻組織來源角色；直接 Owner、基礎角色及有效 Team 世代分別判定。
- 個人 Owner 與獨立直接角色不依賴該組織快照。取有效來源最高角色，分別判定完整讀權與操作資格；封存限制適用異動。
- 公開摘要與具名摘要獨立判定，不提升為完整讀權。提交仍由來源用例重驗資格、版本與狀態。

Owner namespace access 與個別資源權限須各自評估。[規則與回歸案例](#spec)；[正式來源交易](../repository/ports.md)。

<a id="spec"></a>

## 驗收規格

### Owner namespace 與跨來源快照

以下是 [evaluateResourceOwnerAccess](domain/relationship/access-owner.ts) 的純決策。這不是 Repository 角色授權：即使名稱空間不能進入，來源庫的獨立直接角色仍可能有效，另依[權限決策](#architecture-case-scoped-permission)判定。

- 本人：`canManage: true`，`ownerVersion: null`。
- 非本人：僅相同組織快照的有效成員可進入；直接 Owner 才可管理，並附來源版本。其他情況拒絕（`undefined`）。

### 驗收入口

- [跨組織快照、摘要、Team 世代及階層](tests/domain/relationship/can-read-repository.test.ts)
- [本人讀取](tests/domain/relationship/can-read-account.test.ts)
- [存取撤權](domain/relationship/access/README.md#spec-對照案例)、[成員資格與並行](domain/relationship/membership/README.md#spec-對照案例)、[邀請及重送](domain/relationship/invitation/README.md#spec-對照案例)
- 來源命令的共同提交、拒絕後重讀及重送由 [Account](../account/ports.md)、[IAM](../iam/ports.md) 與 [Repository](../repository/ports.md) 驗證。
