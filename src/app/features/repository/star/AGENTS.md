# 星標介面

- **Responsibility**　呈現星標與個人星標清單。
- **Ownership**　星標控制、清單互動與 UI 快取更新。
- **Boundary**　關係唯一性、私有清單及來源可見性由 Repository 契約判定。
- **Dependencies**　Repository Feature Query Keys、公開契約與星標 RPC。
- **Public API**　經 Repository Feature 入口提供 RepositoryStar、ProfileStars。
- **Placement**　星標呈現放此層，規則見來源星標契約。
- **Naming**　區分 Star、Star List 與 Watch。
- **Runtime**　繼承 Feature 約束。
- **Verification**　依 Repository 星標整合測試及 Profile 瀏覽器流程核對本人分類、其他觀看者與撤權。

- **MUST** 加星與取消星使用 Repository 公開操作。更新按鈕、星數與清單時遵守[星標契約](../../../../contexts/repository/CONTEXT.md#星標契約)。
