# 跨 Context 規則

跨域操作使用來源 Context 的[公開契約](../../docs/architecture/context-rules.md)。用[共用索引](../../docs/architecture/shared-context.md)核對消費者。

## 跨域關係

Repository 是業務資源關聯的預設邊界。

- **MUST** 用穩定 ID 解析實際歸屬，確認同庫後判斷授權。跨庫操作依[具名關係契約](../../docs/architecture/resource-model.md#repository-邊界與關係契約)開放。
- **MUST NOT** 單憑共同 Owner、雙端讀取權或搜尋結果建立跨庫關係。

### Account × IAM

- **MUST** IAM 以驗證後的 Principal 識別操作者。授權決策須區分操作者與目標資源。
- **MUST** 有效 Owner 須同時具有該帳戶的有效成員資格與直接 Owner 指派。Enterprise 與 Organization 在所有權移轉、成員退出及角色撤銷後須各有至少一位有效 Owner。三種異動共用帳戶版本檢查。[並行撤銷驗收](../../tests/integration/ownership.test.ts)
- **MUST** 成員資格或角色撤銷後，基於該關係的權限隨之失效；若另有有效授權，IAM 依剩餘依據評估。
- **MUST** Account 提供帳戶與組織結構事實，IAM 提供成員資格、角色與存取決策。

### Account × Repository

- **MUST** Repository 建立或移轉時，依 Account 提供的帳戶類型確認 Owner 為 User 或 Organization。
- **MUST** 移轉後保留既有 Issue 等資源的識別。

### Account × Project

- **MUST** Project 建立或移轉時，依 Account 提供的帳戶類型確認 Owner 為 User 或 Organization。
- **MUST** Project 在 Owner 範圍內獨立編號。

### IAM × Repository

- **MUST** IAM 依 Repository 提供的目標資源、歸屬與可見性評估角色指派及 Outside Collaborator 的特定資源授權。

### IAM × Project

- **MUST** 分別評估 Project 與被引用資源的讀取權；專案可引用多個 Repository，專案存取權不得擴大來源資源權限。

### IAM × Notification

- **MUST** 從撤權生效起，開啟舊通知也須套用當下的授權。
- **MUST NOT** 透過通知、訂閱或關注取得來源資源的額外權限或受保護內容。

### IAM × Explore

- **MUST** 即使索引尚未更新，後續查詢也須遵守已生效的撤權。
- **MUST NOT** 透過結果、摘要、建議、統計或自動完成揭露未授權資訊，或因資源可被搜尋而擴大權限。

### Repository × Project

- **MUST** Repository 頁面上的 Project 連結與 ProjectItem 對來源 Issue 的收錄分開處理。Repository × Project 的同所有者限制只適用於導覽連結。
- **MUST** 保持 [Issue](repository/domain/issue/AGENTS.md)、[文件證據](repository/domain/document/AGENTS.md)、[合約履約](contract/AGENTS.md) 與 [Project Item](project/domain/project-item/AGENTS.md) 的來源事實各由所屬領域維護。

- **MUST** Issue 與 Discussion 的已核發編號在各自的 Repository 資源路徑命名空間內唯一且不得重用，依 [Repository 資源基準](../../docs/architecture/repository-resource-baseline.md)維護。Project 在 Owner 範圍使用獨立序列。跨域定位資源時須保留其編號所屬範圍。
- **MUST** ProjectItem 引用來源資源時，須在 Repository 更名或移轉後仍能識別同一資源。移除 ProjectItem 或刪除 Project 時須保留原始資源。
- **MUST** 重複加入同一來源資源時，同一 Project 至多保有一個對應項目。

### Repository × Notification

- **MUST** Notification 管理使用者對 Repository 的 Watch；通知可定位接收者、來源資源、觸發事件及原因。
- **MUST** 同一來源事件重送時，同一接收者至多產生一則通知。

### Repository × Explore

- **MUST** Repository 擁有業務資源，Explore 以來源類型與穩定 ID 維護衍生索引。
- **MAY** 索引在來源更名、變更、移轉或刪除後最終一致。
- **MUST** 同一來源資源至多保有一筆有效索引。

### Project × Notification

- **MUST** 若 Project 活動觸發通知，須能定位接收者、來源資源、觸發事件及原因。
- **MUST** 通知涉及被引用項目的內容時，依 IAM 決策檢查來源讀取權。

### Project × Explore

- **MUST** 搜尋涵蓋 Project 或其項目時，分別套用 Project 與來源資源的可見性。
- **MUST NOT** 因使用者能找到 Project 而顯示其無權讀取的來源摘要。
