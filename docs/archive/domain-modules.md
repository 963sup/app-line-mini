# Domain 業務模組與交易邊界

目錄以業務語言區隔變更原因。聚合的一致性以正式用例的交易與寫入事實判定。讀取投影、Port 參數與整合事件各保留消費者所需的契約。以下樹列出各 Context 的全部 Domain 檔案，含局部規範。

## 重構前

```text
notification  （無 domain/）
contract/domain/
├── contract-item/
│   └── AGENTS.md
└── contract.ts
project/domain/
├── project-item/
│   └── AGENTS.md
└── project.ts
repository/domain/
├── actions/
│   └── AGENTS.md
├── discussion/
│   └── discussion.ts
├── file/
│   ├── AGENTS.md
│   └── file.ts
├── issue/
│   ├── AGENTS.md
│   ├── issue.ts
│   └── relations.ts
├── label.ts
├── milestone.ts
├── pulse/
│   └── AGENTS.md
├── repository.ts
├── star/
│   └── AGENTS.md
└── wiki.ts
iam/domain/
├── access-invitation.ts
├── can-enter-account.ts
├── can-enter-team.ts
├── can-read-account.ts
├── can-read-repository.ts
└── effective-owner.ts
account/domain/
├── follow/
│   └── AGENTS.md
└── ownership.ts
explore  （無 domain/）
automation  （無 domain/）
```

## 重構後

```text
notification/domain/
├── delivery/
│   └── group-delivery.ts
├── group-binding/
│   └── group-binding.ts
└── inbox/
    └── notice-state.ts
contract/domain/
├── baseline/
│   └── baseline.ts
├── contract/
│   └── contract.ts
├── contract-item/
│   ├── AGENTS.md
│   └── contract-item.ts
└── evidence/
    └── evidence.ts
project/domain/
├── project/
│   └── project.ts
├── project-item/
│   ├── AGENTS.md
│   └── project-item.ts
├── project-view/
│   └── project-view.ts
└── repository-link/
    └── repository-link.ts
repository/domain/
├── actions/
│   ├── AGENTS.md
│   └── workflows.ts
├── activity/
│   └── check-out.ts
├── discussion/
│   └── discussion.ts
├── file/
│   ├── AGENTS.md
│   └── file.ts
├── issue/
│   ├── AGENTS.md
│   ├── issue.ts
│   ├── mentions.ts
│   └── relations.ts
├── label/
│   └── label.ts
├── milestone/
│   └── milestone.ts
├── pulse/
│   ├── AGENTS.md
│   └── pulse.ts
├── repository/
│   └── repository.ts
├── star/
│   └── AGENTS.md
└── wiki/
    └── wiki.ts
iam/domain/
├── authorization/
│   ├── can-enter-account.ts
│   ├── can-enter-team.ts
│   ├── can-read-account.ts
│   ├── can-read-repository.ts
│   └── effective-owner.ts
├── grant/
│   └── access-invitation.ts
└── membership/
    └── owner-eligibility.ts
account/domain/
├── achievement/
│   └── issue-achievement.ts
├── follow/
│   ├── AGENTS.md
│   └── follow.ts
├── ownership/
│   └── ownership.ts
└── team/
    └── parent-team.ts
explore/domain/
└── search/
    └── matching.ts
automation  （無 domain/）
```

## 構件搬移及一致性

| Context | 來源 → 目前構件 | 資料、事件與提交邊界 |
| --- | --- | --- |
| Notification | 通知狀態 Port → inbox/notice-state。綁定 Port 及 Firestore lookup 時效 → group-binding。管理與派送的公開庫資格 → delivery。 | 個人通知狀態依可見來源與指派版本提交。群組查核使用與綁定同筆交易。來源 IssueClosed 的消費、排隊、送出前重查各保留原入口。 |
| Contract | contract.ts → contract 登錄、指紋、意圖；contract-item 標的值與數量／金額規則；evidence 固定版本引用；baseline 基準組成。write-contract 內的修訂值計算 → reviseBaseline。 | Contract 為聚合根，標的在基準內建立。Revision 與目前指標原子寫入。來源證據存在性與權限由交易重檢。Trace 仍由 Contract 持有。 |
| Project | project.ts → project 容器讀取投影、project-item（草稿及 Issue 引用）、project-view 視圖摘要。create-draft-issue → draftTitle。Firestore 關聯條件 → repository-link。 | Project 擁有收錄及連結。寫入時檢查來源庫與 Owner 版本。讀取投影按當下來源資格過濾。視圖有自己的設定版本。 |
| Repository | 平鋪 repository、label、milestone、wiki → 各自同名模組。Issue 提及、Actions 工作流程篩選、Attendance 簽退、Pulse 摘要 → issue、actions、activity、pulse。 | Issue、Discussion、File 模型保留既有位置。事件與來源異動共同提交。Attendance 的 active 指標、session、receipt 與事件仍在同筆交易。Star 的使用者／庫唯一鍵及 IAM 查核仍由既有寫入入口保證。 |
| IAM | can-enter-account、can-enter-team、can-read-account、can-read-repository、effective-owner → authorization。access-invitation → grant。change-owner-eligibility 的資格轉移 → membership。 | IAM 判定可操作性，邀請有獨立 attempt 與期限。Account 提供版本化資格事實，Repository 擁有庫的具名授權。 |
| Account | ownership.ts → ownership/ownership。set-follow 與 Adapter 的自我追蹤檢查 → follow。manage-teams 的父鏈變更 → team；首次完成 Issue 的成就判定 → achievement。 | Account 以組織版本原子更新團隊結構。Follow 保留定向邊及原 ID，Profile 與 Achievement 沿用資料來源。 |
| Explore | search-resources 的比對、排序及截取 → search/matching。 | 查詢聯合來源公開入口。無獨立搜尋索引或寫入交易。 |
| Automation | 盤點 AGENTS.md、CONTEXT.md、language.md，沒有獨立執行程式。 | Repository Actions 與來源事件仍由 Repository 擁有。 |

### 模型種類與公開契約

- Contract 是聚合根。Contract Item 有受基準管理的穩定識別。Baseline 與 Evidence 表達固定值；Evidence 以 File ID、Revision ID 定位來源。修訂運算產生新的基準值，由交易保存。
- Issue、Discussion 與 Milestone 有各自的識別及狀態轉移。Label 正規化名稱與顏色。Attendance 以 session 和 active 指標保護單一進行中紀錄。IssueClosed 與 Attendance 事件沿用 Repository 公開契約及事件匯流排。
- ProjectItem 以穩定 ID 區分草稿與被收錄的 Issue。ProjectViewSummary 與 UI 的 Project 是讀取模型。持久化使用的關聯只儲存對應識別；查詢時重新取得可見來源。
- IAM 的 authorization 函式消費成員、直接 Owner、團隊或具名授權等事實。Account 管理團隊階層，IAM 管理團隊資格。邀請是具到期時間與嘗試識別的生命週期模型。
- Explore 的 matching 是搜尋政策；Notification 的 GroupBinding 提供身分與版本事實，delivery 在來源事件與實際派送時使用不同條件。兩個 Context 都只對自己擁有的規則負責。
- 目前目錄依實際可共用的模型設立。User、Enterprise 與 Organization 的既有資料仍由 Account 授權入口及交易讀寫。Star 的讀寫、已儲存視圖的持久化、查詢及 UI 元件仍使用原有 Port。Explore 的 Index、Topic 與 Collection 及 Notification 的 Watch、Subscription 依各章程記錄交付狀態。

## 工具與依賴比較

以同一工作樹兩次執行架構驗證器的 `--view`，依來源／目標路徑去重計算依賴。Graphify CLI 用於比較拓撲，Repomix 封裝 Domain、公開契約、章程、集合所有權與驗證器。ast-grep 枚舉領域函式；TypeScript Native LSP 從呼叫位置取得 reviseBaseline、registerContract、reparentTeam、eligibleForGroupDelivery 與 matching 的定義及引用。

| 指標 | 重構前 | 重構後 |
| --- | ---: | ---: |
| 生產 Domain 模組檔 | 17 | 35 |
| 外層指向 Domain 的模組依賴 | 57 | 90 |
| 同層 Domain 模組間依賴 | 0 | 9 |
| Domain 指向外層依賴 | 0 | 0 |
| 跨 Context 的生產模組依賴 | 130 | 130 |
| 登記的 Firestore 集合所有權 | 43 | 43 |

Graphify 代碼圖由 3569 個節點、10359 條邊及 169 個社群，變為 3621 個節點、10746 條邊及 182 個社群。

逐筆比對集合名稱與所有者、跨 Context 依賴的來源與目標、既有持久化呼叫的位置模組與 API 名稱，全部相符。17 個公開 contracts 檔案及 UI 索引所列出的匯出名稱與種類亦相同。

新增的向內依賴反映呼叫端直接使用規則所有者。Contract 的基準組合標的與證據，Project 投影組合項目及視圖，Notification 的派送資格取用綁定模組的來源事實。Graphify 社群包含測試、文件及非 Domain 程式，社群數量不直接衡量業務內聚性。

## 驗收入口

架構驗證器檢查模組位置、匯入方向、私有入口及循環。隔離 Emulator 與 Playwright 從正式入口驗證授權、並行、重送與撤權。規則歸屬仍須以程式審查及行為測試確認，語意相同但改寫或改名的規則無法由名稱檢查完整識別。


| 驗收範圍 | 既有案例 |
| --- | --- |
| Notification 登錄個人狀態、群組綁定與派送 | [收件匣](../../tests/integration/notification-inbox.test.ts) · [群組通知](../../tests/integration/line-group-notifications.test.ts) |
| Contract 生效基準、修訂與 Issue Trace | [修訂](../../tests/integration/contract-injection.test.ts) · [Issue 狀態與合約隔離](../../tests/integration/discussion-issue-contract.test.ts) |
| Project 認領來源及同 Owner 關聯 | [連結用例](../../src/contexts/project/tests/integration/repository-link/manage-repository-links.test.ts) · [Project 畫面](../../tests/browser/projects.spec.ts) |
| Repository 出勤、活動統計與庫內操作 | [活動交易](../../tests/integration/activity.test.ts) · [Pulse](../../src/contexts/repository/tests/integration/pulse/read-pulse.test.ts) · [瀏覽器](../../tests/browser/repositories.spec.ts) |
| IAM 授權與 Account 結構 | [授權撤銷](../../tests/integration/repository-named-access.test.ts) · [邀請](../../tests/integration/access-invitations.test.ts) · [所有權](../../tests/integration/ownership.test.ts) · [成就](../../tests/integration/issue-achievement.test.ts) |
| Explore 可見來源與撤權 | [搜尋](../../src/contexts/explore/tests/application/search/search-resources.test.ts) |
| 架構正反例、跨域契約演進 | [依賴邊界](../../tests/architecture/boundaries.test.mjs) · [生命週期](../../tests/architecture/lifecycle.test.mjs) |

### 實際結果

`pnpm verify:full` 退出碼 0。Node 單元及 Emulator 整合 137/137，應用 Playwright 49/49，Firebase 身分 2/2，Firebase 瀏覽器 3/3，Rich Menu 1/1 全數通過。最終 Domain 程式與架構正反例另以獨立 Emulator 重跑 Node 全套，137/137 通過。Lint、格式、正式建置、Bundle 上限與型別檢查均通過。驗收環境為本機 Emulator 與 Chromium；未部署或連接正式 LINE／Firebase。

共享工作樹在瀏覽器驗收期間另新增 Repository Actions 使用量與 Issue 視圖來源。依賴表採本次領域搬移完成時的 AST 快照。收尾時重新掃描當前工作樹的 742 個 TypeScript 檔案，架構與型別檢查通過，Domain 仍為 35 個程式檔；本輪瀏覽器數據對應測試啟動時的建置。
