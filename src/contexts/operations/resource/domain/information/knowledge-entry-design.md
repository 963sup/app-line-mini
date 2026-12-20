# Content 知識條目設計提案

> 狀態：候選設計（Design Proposal）。現行權責、操作及生效條件以 [CONTEXT.md](../../../../collaboration/repository/CONTEXT.md)、[language.md](../../../../collaboration/repository/language.md)、[model.md](../../../../collaboration/repository/model.md)、[ports.md](../../../../collaboration/repository/ports.md) 及正式契約為準。本文件不授予新增能力、跨域依賴、資料遷移或權限變更。

## 1. Strategic Design

知識條目的核心業務價值是讓組織查閱具固定證據、經明示驗證及發布，且依當前來源資格可披露的知識主張。驗證表示具名 Owner 對主張及證據作出的決定，不等於系統證明主張必然為真。

| DDD 概念        | 設計                                              |
| --------------- | ------------------------------------------------- |
| Domain          | Business Resource Governance and Collaboration    |
| Subdomain       | Verifiable Knowledge Curation（可驗證的知識策展） |
| Classification  | Core Domain                                       |
| Bounded Context | `content`                                         |
| Domain Module   | `knowledge-entry`                                 |
| Aggregate Root  | `KnowledgeEntry`                                  |

戰略分類及共同治理依 [Domain Map](../../../../domain-map.md)。知識條目模組不擁有 Wiki、原始文件、群聊摘要、AI 建議、搜尋索引或通知派送。

## 2. Domain Module

首批維持一個 `knowledge-entry` 模組，負責固定主張、證據引用、驗證、發布及撤回。這些概念共享一個一致性邊界，不需要各自成為模組或持久化根。

| 模組                   | 責任                     | 狀態                            |
| ---------------------- | ------------------------ | ------------------------------- |
| `knowledge-entry`      | 固定主張與治理生命週期   | 現行                            |
| `knowledge-revision`   | 知識內容修訂、更正與歷史 | 候選；先確認是否仍屬 Entry 聚合 |
| `knowledge-review`     | 獨立審閱流程、決策及職務 | 候選；需多人審閱用例            |
| `knowledge-collection` | 知識集合及組織           | 候選；需獨立集合生命週期        |
| `taxonomy`             | 分類及詞彙治理           | 候選；需獨立分類治理需求        |
| `knowledge-relation`   | 知識間的語意關係         | 候選；需具名關係及兩端授權契約  |

候選名稱僅供設計討論。應在實際用例證明存在獨立生命週期、語言或不變量後，才決定是否拆分。

## 3. Domain Model

### 3.1 Aggregate Root 與 Value Objects

- KnowledgeEntry：（Aggregate Root）、KnowledgeEntryId id、KnowledgeScope scope、KnowledgeClaim claim、EvidenceReference evidence、KnowledgeState state、Version version；KnowledgeScope：（Value Object）、OwnerId ownerId、RepositoryId repositoryId、OwnerGeneration ownerGeneration；KnowledgeClaim：（Value Object）、string title、string statement。
- EvidenceReference：（Value Object）、FileId fileId、RevisionId revisionId；Verification：（Value Object）、ActorId verifiedBy、Timestamp verifiedAt；Publication：（Value Object）、ActorId publishedBy、Timestamp publishedAt。
- Withdrawal：（Value Object）、ActorId withdrawnBy、Timestamp withdrawnAt；KnowledgeEntry *-- KnowledgeScope；KnowledgeEntry *-- KnowledgeClaim。
- KnowledgeEntry *-- EvidenceReference；KnowledgeEntry *-- "0..1" Verification；KnowledgeEntry *-- "0..1" Publication。
- KnowledgeEntry *-- "0..1" Withdrawal。

| Model             | DDD Building Block | 語意                              |
| ----------------- | ------------------ | --------------------------------- |
| KnowledgeEntry    | Aggregate Root     | 可穩定識別的知識主張及其治理決定  |
| KnowledgeScope    | Value Object       | 原 Owner、Repository 及歸屬世代   |
| KnowledgeClaim    | Value Object       | 固定的標題及可核對陳述            |
| EvidenceReference | Value Object       | 同庫 File 與固定 Revision 的引用  |
| Verification      | Value Object       | 有權 Actor 的明示驗證決定         |
| Publication       | Value Object       | 有權 Actor 的發布決定             |
| Withdrawal        | Value Object       | 有權 Actor 的撤回決定（候選紀錄） |
| KnowledgeState    | State Type         | 合法生命週期狀態                  |

這是概念及候選型別模型，不是現行 Firestore Schema。Value Object 按值表達語意，沒有獨立識別與生命週期；不必各自成為 Class、檔案、Aggregate 或 Collection。現階段沒有需要獨立識別的子 Entity。

### 3.2 Identity、Scope 與 Consistency

- 條目由 `ownerId + repositoryId + id` 定位，並固定於原 Repository 歸屬世代。
- `ownerGeneration` 保護原歸屬；Repository 移轉再移回不得使舊條目復活。它與 Entry 的並行控制版本不同。
- 條目的標題、主張及證據在 Draft 建立後固定；重送相同 Draft 不重複建立，不同內容使用同一識別則衝突。
- 固定 Revision 不等於最新 File 版本。原始檔及版次由 Content 持有，Repository 提供其資源範圍與完整讀權。
- 驗證、發布及撤回屬於同一 Aggregate 的決策。Owner 資格、證據及條目寫入在必要的共同 UnitOfWork 內查核。
- 驗證及發布目前不要求不同 Actor。獨立審閱、職務分離及驗證效期均待具名用例核定。

## 4. Aggregate Lifecycle

初始 → Draft: draft；Draft → Verified: verify；Verified → Published: publish；Published → Withdrawn: withdraw；Withdrawn → 終止。

| State     | 業務意義                     | 讀取資格         |
| --------- | ---------------------------- | ---------------- |
| draft     | 固定主張與證據已建立，未驗證 | 有效 Owner       |
| verified  | 已明示驗證，尚未發布         | 有效 Owner       |
| published | 已正式發布                   | 具完整來源讀權者 |
| withdrawn | 已撤回，終止現行生命週期     | 現行入口不披露   |

所有可讀狀態仍須符合當前 Repository、歸屬世代與證據查核。封存 Repository 禁止變更；證據失效時停止披露，但未封存且具管理資格的 Owner 仍可撤回已發布條目。

證據失效不是撤回決定，讀取不得因此自動修改生命週期。現階段不增加 `invalid`、`expired` 等持久化狀態。證據恢復後是否允許重新披露尚待政策核定；現行程式重新查核證據，若其餘條件仍成立，未撤回的條目可再次讀取。

### 4.1 Named Operations

現行 Operation ID 不變；共同 HTTP 入口為 `POST /api/knowledge/entries`。實際契約見 [knowledge-entry.contract.ts](../../../contracts/resource-knowledge-entry-knowledge-entry.contract.ts)。

| Operation ID                      | Actor / Authorization                               | Policy / State                                                    |
| --------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------- |
| knowledge.knowledgeEntry.read     | 已驗證 Actor，具完整來源讀權；未發布另須 Owner 資格 | 查核歸屬、世代、可披露狀態及固定證據；不修改業務狀態              |
| knowledge.knowledgeEntry.draft    | 來源 Repository 個人本人或組織有效直接 Owner        | 未封存、同庫有效固定證據；建立 version 1 或接受相同 Draft 重送    |
| knowledge.knowledgeEntry.verify   | 同上                                                | draft、當前 version、有效證據；記錄驗證者並遞增版本               |
| knowledge.knowledgeEntry.publish  | 同上                                                | verified、當前 version、有效證據；記錄發布者並遞增版本            |
| knowledge.knowledgeEntry.withdraw | 同上                                                | published、當前 version；即使證據失效仍可撤回，遞增版本且不再披露 |

失敗結果沿用正式契約：`unauthenticated`、`forbidden`、`invalid`、`conflict`、`not-found`。非法或過期命令不產生寫入；狀態轉移重送可回傳衝突，客戶端依當前資格重讀，不得重複產生效果。

## 5. Candidate TypeScript Model

現行 [Domain 實作](../../../domain/resource-information-knowledge-entry.model.ts) 已具備純函式狀態轉移及版本控制。候選模型採 Discriminated Union，強化決策紀錄與狀態之間的型別關係，不建立通用 Aggregate Base Class。

```typescript
type KnowledgeScope = Readonly<{
  ownerId: string
  repositoryId: string
  ownerGeneration: number
}>

type KnowledgeClaim = Readonly<{
  title: string
  statement: string
}>

type EvidenceReference = Readonly<{
  fileId: string
  revisionId: string
}>

type Verification = Readonly<{
  verifiedBy: string
  verifiedAt: number
}>

type Publication = Readonly<{
  publishedBy: string
  publishedAt: number
}>

type Withdrawal = Readonly<{
  withdrawnBy: string
  withdrawnAt: number
}>

type KnowledgeEntryBase = Readonly<{
  id: string
  scope: KnowledgeScope
  claim: KnowledgeClaim
  evidence: EvidenceReference
  version: number
}>

export type KnowledgeEntry = Readonly<
  KnowledgeEntryBase &
    (
      | { state: 'draft' }
      | { state: 'verified'; verification: Verification }
      | {
          state: 'published'
          verification: Verification
          publication: Publication
        }
      | {
          state: 'withdrawn'
          verification: Verification
          publication: Publication
          withdrawal: Withdrawal
        }
    )
>
```

候選型別使驗證後必有 Verification、發布後必有 Publication、撤回後保留先前決策並具 Withdrawal。型別本身不能取代 Runtime Validation、合法狀態轉移及交易內查核。

現行模型使用扁平 `title`、`claim`、`verifiedBy`、`publishedBy`，作用域由 Command 及 Store 傳遞；目前沒有決策時間及獨立撤回者欄位。候選時間以可信服務端時間作為顯式輸入；時間語意、格式與取得時機需另行核定，不能在純 Domain 函式內直接讀取時鐘。

導入前需確認審計用途、既有資料相容性及公開輸出契約；不能推造歷史決策時間或撤回者，也不因候選型別自動執行遷移、回填或雙寫。

## 6. Context Mapping

- Content · Knowledge Entry （fixed evidence）→ Content · File Revision；Content · Knowledge Entry （source scope）→ Repository: Ownership / Scope；Repository: Ownership / Scope （authorization）→ IAM: Eligibility。
- IAM: Eligibility （membership facts）→ Account: Membership / Owners；Content · Conversation ⇢ |candidate knowledge| Content · Knowledge Entry；Content · Knowledge Entry ⇢ |authorized discovery| Resource search。
- Content · Knowledge Entry ⇢ |publication event| Repository inbox: Delivery。

實線表示現行事實供需。知識條目與檔案同屬 Content，各自維持不同的聚合。虛線表示尚待核定的協作。

| 來源                      | 權威事實                       |
| ------------------------- | ------------------------------ |
| Content / Knowledge Entry | 固定知識主張、驗證、發布、撤回 |
| Content / File            | 原始檔與固定版次               |
| Repository                | 來源資源、歸屬、封存、Wiki     |
| Account                   | 身分、組織、成員與直接 Owner   |
| IAM                       | 存取及操作資格                 |
| Content / Conversation    | 對話、摘要及候選事項           |
| 帳戶目錄                  | 授權探索及衍生查詢             |
| Repository 收件匣         | 通知及派送                     |

Application 透過自身具名 Outbound Port 取得來源事實；Bootstrap 注入 Repository 資格查詢、File 版次查詢與共同 TransactionScope，Infrastructure 實作持久化。Knowledge 不直接讀寫來源私有集合，不因引用或發布授予額外來源權限。

現行不需新增 Domain Event、Integration Event 或 Outbox。僅在存在具名獨立消費者及安全失效交付需求時評估發布／撤回事件；事件、索引、快取及通知不得取代當前授權與來源查核。

## 7. Hexagonal Architecture 與持久化

知識條目沿用 Content 模組結構 和現有公開入口。只有具體需求成立時才新增 Query、Event Handler 或其他模組。

知識條目沿用 Firestore 根集合 `knowledgeEntries`，現行 Adapter 使用穩定 tuple key 定位 Owner、Repository、Entry ID，並查核 ownerGeneration。不為 Evidence、Verification、Publication 或 Withdrawal 建立獨立集合。

## 8. 現況與改進方向

| 項目                   | 現行程式                                   | 候選方向                     |
| ---------------------- | ------------------------------------------ | ---------------------------- |
| Aggregate              | 單一 Entry                                 | 保留                         |
| Lifecycle              | 四狀態純函式轉移                           | 保留                         |
| Concurrency            | 版本條件及 UnitOfWork                      | 保留                         |
| Ownership              | 歸屬世代查核                               | 保留                         |
| Evidence               | 同庫固定 Revision 與 File 對應查核         | 釐清存在、有效及恢復披露語意 |
| State typing           | state + optional 決策者                    | Discriminated Union          |
| Decision history       | 驗證者、發布者                             | 評估決策時間及撤回者         |
| Discovery              | HTTP 依 Owner、Repository 和 Entry ID 查閱 | 優先評估授權清單             |
| Revision / correction  | 未建模                                     | 具名用例核定後再設計         |
| Taxonomy / RAG / graph | 非現行能力                                 | 有需求才評估                 |

### 8.1 驗收計畫

依 [RG-01–RG-08](../../../../domain-map.md#統一治理模型) 選擇可觀察驗收案例，先重用 [現有 Integration Test (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)，新增能力成立時補充最小充分的測試。

| 驗收面向                 | 可觀察結果                                                     |
| ------------------------ | -------------------------------------------------------------- |
| Identity / Ownership     | 拒絕不同 Owner 或原歸屬世代；移轉再移回不復活舊條目            |
| Evidence                 | 拒絕跨庫或錯誤固定版次；證據失效不披露；符合資格仍可撤回       |
| Authorization            | 非 Owner 無法寫入或讀取未發布內容；撤權後不得披露              |
| Lifecycle                | 禁止跳過驗證發布；撤回後不再披露；封存禁止變更                 |
| Concurrency              | 同版本並行驗證僅一個成功；過期命令無寫入                       |
| Replay                   | 相同 Draft 重送不重建；不同主張共用識別衝突                    |
| Consistency              | 來源資格及條目寫入同一交易；拒絕後權威狀態不變                 |
| Candidate typing / audit | 非法狀態或不完整紀錄無法建立或載入；保留既有公開契約（待核定） |

整合測試涵蓋固定證據、Draft 重送與衝突、非 Owner 限制、跳過驗證、並行驗證、撤權、失效證據、撤回及歸屬世代。HTTP 案例另檢查封存限制、狀態碼與回應欄位。

## 9. 演進順序與未決事項

1. 保留現行 Entry 邊界，明定證據有效性與失效後恢復披露政策；證據存在不能替代明示驗證。
2. 依實際審計需求決定狀態型別強化、決策時間及撤回者紀錄；確認相容性與留存責任。
3. 評估按 Repository 查閱 Knowledge Entry 清單。所有清單、摘要、計數及搜尋結果仍須符合當前來源資格與證據有效性。
4. 有具名用例才擴展主張類型、多證據、修訂、更正、多人審閱、分類或知識集合。
5. 只有具名消費者及授權、失效、重送語意獲得驗證後，才接入搜尋、事件通知、AI RAG 或 Knowledge Graph 等衍生能力。

Content 以單一 knowledge-entry 模組管理主張與決策，沿用一個聚合根與一個持久化根集合。

## 10. References

- [Domain Map](../../../../domain-map.md)
- [Context Charter](../../../../collaboration/repository/CONTEXT.md)
- [Ubiquitous Language](../../../../collaboration/repository/language.md)
- [Current Domain Model](../../../../collaboration/repository/model.md)
- [Operations and Ports](../../../../collaboration/repository/ports.md)
- [Domain implementation](../../../domain/resource-information-knowledge-entry.model.ts)
- [Application use case](../../../application/resource-manage-knowledge-entry.command.ts)
- [Outbound Port](../../../application/resource-knowledge-entry-store.out-port.ts)
- [Bootstrap](../../../../../bootstrap/operations/content/content-knowledge-entry.server.ts)
- [Firestore Adapter](../../../../../infrastructure/persistence/resource/firestore/resource-knowledge-entry.server.ts)
- [Integration tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

分析起始基準：`work`，commit `677697fafbe856b62cfdfc9293b3eed3f1a9df24`。撰寫前已重新查閱現行 Charter、Model、Domain 及 Application。此文件僅保存候選設計，不修改現行程式、權責或公開契約。
