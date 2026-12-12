# Repository Insights 架構圖與能力盤點備存

狀態：2026-12-12（Asia/Taipei）設計備存；現況依 [ff3c169](https://github.com/963sup/app-line-mini/commit/ff3c169a097c116de83312be0f5d44f0015f40d3)。以下缺口為後續規劃，不是已核定的實作或遷移指令。現行權威為 [Insights 來源契約](../architecture/repository-insights-ui-spec.md)、[Repository 模型](../../src/contexts/repository/model.md) 與 [架構矩陣](../development/architecture.md)。

## 1. 十二個 Insights 的最小架構（前次交付圖備存）

箭頭表示來源事實至畫面的概念資料流，而非程式碼匯入方向。

```mermaid
flowchart TD
    V[Version history] --> O[Named Operations]
    D[Discussion] --> O
    I[Issue relations] --> O
    T[Traffic] --> O
    R[Actions Run] --> O
    O --> A[Application / Ports]
    A --> S[Shared Infrastructure: Firestore / IAM / RPC / Query Cache]
    S --> U[12 Insights Views]
```

實際程式碼依賴方向依生效架構；不能由上圖推定 Domain 依賴 Infrastructure。

```mermaid
flowchart LR
    UI[Routes / App] --> C[Named Operation Contracts]
    UI --> RPC[RPC / HTTP]
    RPC --> B[Bootstrap]
    B --> A[Application]
    A --> D[Domain Modules]
    A --> P[Outbound Ports]
    B --> F[Firestore Adapters]
    F -. implements .-> P
    F --> IAM[Existing IAM and transactions]
```

| 原則 | 實施 |
| --- | --- |
| 操作原子化 | 觀測與去重、成功投遞嘗試與 Run 收據共同提交 |
| 契約具名化 | 每項業務意圖有唯一 Operation ID，REST 與 RPC 可共用 |
| 資源明確化 | Actor、Owner、Repository、來源端點、時間區間明確定位 |
| 流程可組合化 | 共用版本、討論、Issue 關係及 Actions 來源事實 |
| 基礎設施共用化 | Firestore、IAM、Transaction、RPC、Query Cache |

版本視圖使用 repository.versionControl.read；Pulse 使用 repository.pulse.read。新增具名操作為 repository.community.insights、repository.traffic.read、repository.traffic.observe、repository.dependency.read、repository.actionRun.metrics。新增持久化來源為 repositoryTrafficDays、repositoryActionAttempts；沒有獨立統計資料庫。十二個視圖已接線，但 Network 單父、Traffic 已登入觀測、Dependency 直接阻擋、Actions 內部投遞觀測等限制依現行來源契約。前次驗收 14/14 純測試、13/13 整合、9/10 瀏覽器取得通過證據；剩餘斷言修正後未重跑，未確認正式部署。

## 2. GitHub 業務能力缺口（候選）

下表以正式操作為判準，不以目錄名或 UI 占位判斷。GitHub REST 路徑均相對於 https://api.github.com/repos/{owner}/{repo}；是外部設計參考，不是本系統已上線 URL。Repository 所有權仍由現行資源契約決定。

| 優先級 | 尚無正式操作的能力 | GitHub REST 參考 | 最小領域起點 |
| --- | --- | --- | --- |
| P0 | 刪除、重新命名分支、設定預設分支 | DELETE /git/refs/heads/{branch}；POST /branches/{branch}/rename；PATCH repository | branches：HEAD、預設指標、PR 引用及名稱唯一性 |
| P0 | PR 審查及要求審查 | POST /pulls/{number}/reviews；POST /pulls/{number}/requested_reviewers | pull：固定 HEAD 的 Review 與 Reviewer |
| P0 | PR 一般留言及差異留言 | POST /issues/{number}/comments；POST /pulls/{number}/comments | pull：具名留言與固定差異定位；共用既有留言規則 |
| P0 | PR 草稿、修改、重開及更新來源 | PATCH /pulls/{number}；PUT /pulls/{number}/update-branch | pull：合法轉移及重驗兩端版本 |
| P0 | 分歧合併、共同祖先及多父提交 | PUT /pulls/{number}/merge；POST /merges | commits / pull：資源級三方合併及衝突拒絕 |
| P0 | 分支保護及必要審查政策 | PUT /branches/{branch}/protection；POST /rulesets | branches：最小保護政策，交易內重驗 |
| P1 | Tag | POST /git/refs（refs/tags）；GET /tags | tags：不可變版本標記 |
| P1 | Release 與發布附件 | POST /releases；GET /releases | releases：固定 Commit 的發布狀態；附件沿 Content |
| P1 | Fork 同步 | POST /merge-upstream | fork：經授權的來源歷史及合法 HEAD 轉移 |
| P1 | Repository Template | POST /repos/{template_owner}/{template_repo}/generate（完整路徑） | repository：明確可複製的內容範圍 |
| P1 | Topics、Custom Properties | PUT /topics；PATCH /properties/values | repository：受治理分類及型別屬性；先核定需求 |
| P1 | Commit Status、Checks | POST /statuses/{sha}；POST /check-runs | commits：具名檢查、固定版本、可信結果來源 |
| P1 | 公開 Workflow 觸發、取消、重跑、Job／Step／Artifact | POST /actions/workflows/{workflow_id}/dispatches；POST /actions/runs/{run_id}/cancel；POST /actions/runs/{run_id}/rerun；GET /actions/runs/{run_id}/jobs；GET /actions/runs/{run_id}/artifacts | actions：依來源 Actions 契約核定首個具名業務 Workflow；保留 Attempt 終態 |
| P2 | Repository Webhook 訂閱及派送管理 | POST /hooks；GET /hooks/{hook_id}/deliveries | Interaction / Repository：復用來源事件、具名綁定及可靠交付；先核定外部端點政策 |

以上是 Repository 範圍的優先候選清冊，並非 GitHub 全 API 覆蓋率。現有 File/Wiki 版次、Issues、Labels、Milestones、Discussion、IAM、Notification、Project、Contract、內部 Actions 不重造。版本控制已有 Data document、單父 DAG、快轉、Fork、PR；缺少既有 File/Wiki 的分支化、容量演進及完整 Fork 拓撲，屬部分實施而非全新模組。Issue 標題/本文修改、移轉與 PR 共用分類及指派亦須逐項核對現有契約。現有 LINE Webhook 不等同任意 Repository Webhook。

## 3. API 接線策略

現行 HTTP 已有 /api/repositories/$ownerId/$repositoryId/issues、Issue 明細/留言、Actions Run 讀取等；版本控制主要由 RPC 提供。下一步可提供與 GitHub 類似的 /api/repositories/{ownerId}/{repositoryId}/branches、/commits、/compare/{base}...{head}、/forks、/pulls、/contents/{path}、/stats/contributors 等資源路徑。每項輸入、輸出、授權、狀態碼及分頁須有明確契約；舊入口保留，同一意圖共用同一來源用例。GitHub SHA 與本庫 UUID 不能假裝等價；不宣稱 GitHub API 完全相容。

建議先補分支生命週期，再做 PR 審查與保護、分歧合併、Tag/Release；公開 Workflow 依 [Actions 來源契約](../../src/contexts/repository/domain/actions/README.md) 核定。完整 Git Protocol、任意程式 Runner、Package Registry、Pages、程式碼掃描等非目前業務資料治理的必要前提。新增能力均由 Domain → Application/Contracts → 原生交易 → HTTP/RPC → UI → 定向驗收垂直打通，不預建通用框架。

## 4. 官方參考

- [Repositories](https://docs.github.com/en/rest/repos/repos)
- [Branches](https://docs.github.com/en/rest/branches/branches) · [Protection](https://docs.github.com/en/rest/branches/branch-protection) · [Git refs](https://docs.github.com/en/rest/git/refs)
- [Pull requests](https://docs.github.com/en/rest/pulls/pulls) · [Reviews](https://docs.github.com/en/rest/pulls/reviews) · [Review requests](https://docs.github.com/en/rest/pulls/review-requests)
- [Commit statuses](https://docs.github.com/en/rest/commits/statuses) · [Actions](https://docs.github.com/en/rest/actions)

## 2026-12-12 範圍裁定與最小實施

使用者排除第 4 Releases、第 7 Checks / Commit Status、第 9 Repository Webhooks；其他選定能力由來源 Domain Module 接入既有 Application、契約、交易及 UI。Actions 依 [來源契約](../../src/contexts/repository/domain/actions/README.md) 進行最小具名工作流，不新增通用 Runner。

本次實施範圍：Branch lifecycle、單一保護政策、PR 草稿／審查／留言／重開／固定版本更新及資料級雙父合併、Tag、Fork 快轉同步、Topics／Properties／Template，以及公開 Snapshot inventory Workflow。REST 提供資源化讀取及共享版本控制具名寫入入口；Actions 使用獨立 dispatch、enable、disable、cancel、rerun URL。沒有宣稱完整 GitHub API 相容。保留既有容量限制及未版本化 File/Wiki 邊界。

資料與狀態規則以 [Repository 模型](../../src/contexts/repository/model.md)、[Actions 契約](../../src/contexts/repository/domain/actions/README.md)、[生成的 HTTP 清冊](../../src/routes/api/README.md) 為準。上節原始架構圖及盤點保留歷史意義。
