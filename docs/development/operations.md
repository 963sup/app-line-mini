# 新增與遷移 Operation

Operation 表示操作者對業務資源的一個意圖，由擁有該用例與不變量的 Context 維護。穩定的 operationId 識別意圖，HTTP 與 RPC 共用其輸入、結果及授權政策。

1. 從操作者、資源及預期結果定位來源 Context。先沿既有 Adapter 追到 Composition 與 Application Use Case，確認相同操作已有的授權及交易邊界。查找 HTTP 入口時使用 [API 路由對照表](../../src/routes/api/README.md)。
2. 依消費端需求選擇 HTTP、RPC 或兩者。新增操作時依[契約規範與 Scaffold 用法](../../src/core/operation/README.md)執行 dry-run，核對名稱、方法、路徑與預計生成的檔案。遷移既有操作時沿用客戶端使用的路徑、方法與狀態碼。
3. 在來源 Context 完成輸入與輸出 Schema，讓各傳輸接到同一用例。可參照同時提供 HTTP 與 RPC 的 [Repository Query](../../src/contexts/repository/contracts/operations/repository/read-public-container.contract.ts)，以及須驗證身分的 [Notification Command](../../src/routes/functions/repository/inbox/set-notice-state.functions.ts)。
4. 從實際入口測試成功、無效輸入、身分與資源授權拒絕，以及適用的重送行為。局部變更先執行對應入口測試與 `pnpm check:contracts`；跨層變更依[驗收入口](pnpm.md#驗收入口)擴大選測範圍。
5. 新增、移除或調整 HTTP 路由、方法或契約後，執行 `pnpm docs:api` 重新產生對照表，在同一份 diff 核對 README 與程式碼。`pnpm check:api-docs` 可單獨檢查同步狀態，Verification 的 `static` job 也會執行此檢查。

腳手架、契約檢查與路由表產生器的用法見 [Operation 工具](../../scripts/operation/README.md)。

以 Repository 公開摘要為例，HTTP GET 與應用內 RPC GET 都要覆蓋以下結果：未公開時讀取不到、公開後取得相同標題、撤回公開後再次拒絕。可沿[瀏覽器驗收](../../tests/browser/repositories.spec.ts)的 HTTP 請求與訪客頁面驗證。另以[契約測試](../../src/contexts/repository/tests/contracts/repository/read-public-container.test.ts)驗證無效定位欄位及缺少標題的成功回應。受限寫入另需測試未登入、無權限及拒絕後未寫入。生成時的「拒絕輸入」測試只涵蓋初始狀態，接入用例時應改成實際的業務驗收。方法與路徑範例見[契約規範](../../src/core/operation/README.md#依呼叫者選擇方法)。

擴充既有 Operation 時，從[現行來源契約](../../src/contexts/README.md#從既有-operation-id-找來源)取得 Context、業務模組和操作檔名，沿用已發布的完整 ID 與身分政策。移交後 ID 前綴可能與目錄不同。例如公開瀏覽使用 `repository browse-resources --module=browse --id=explore.resources.browse`。新增操作仍使用 `context.resource.action`。先用 `--dry-run` 檢視契約、Adapter 與 Route 的變更清單。已完成接線的操作以既有 Adapter 所呼叫的 Composition 為依據；自訂參數映射或無法辨識的呼叫方式需要人工核對。

LINE 群組操作另查[交互入口對照](../design/line-group-interaction.md#交互入口與驗收)、[管理者操作](line-group-integration.md#使用者操作)及[Conversation 政策、摘要與重試](line-conversation.md)。

## 型別參考

執行 `pnpm docs:reference`，TypeDoc 會依 [Operation 公開契約](../../src/core/operation/contract.ts) 與 TSDoc 重建 `.data/docs/operation/`。從 `index.md` 查閱型別、函式和來源連結。該目錄只存生成檔，不提交。CI 執行 `pnpm check:api-docs` 時也會在暫存目錄驗證文件生成。文件工具使用相容的 TypeScript 編譯器，專案型別仍由 `pnpm typecheck` 驗收。

## 傳輸選擇與責任

| 選擇              | 決策依據與驗收                                                                                                                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP              | 有外部消費者、公開 API 或直接控制 HTTP 的需求。依資源語意選方法，保留已發布路徑、回應及拒絕狀態。                                                     |
| RPC               | React、Loader、Query、表單等應用內呼叫者使用 Server Function。純查詢原則上使用 GET，異動使用 POST。更換方法須回查身分中介層、快取與請求資料的可見性。 |
| Both              | 同一業務意圖同時有兩種呼叫需求。兩個 Adapter 共用 ID、輸入輸出 Schema、身分政策、Composition 與用例，分別測試傳輸差異。                               |
| Internal          | Context 公開契約、事件處理或背景流程直接呼叫所需能力。僅在有外部或 UI 消費者時增加對應入口。                                                          |
| Protocol-specific | Session、LINE 簽章、下載及串流依原協定驗收。Vercel Cron 是外部呼叫者，即使 URL 含 internal，仍須保留已設定的 HTTP GET、服務身分驗證及重試回應。       |

入站 Adapter 解析請求、取得身分、驗證契約並映射回應。來源用例與 Domain 負責資源授權、業務狀態與事件，持久層維護交易原子性。依實際依賴引入 Port。

## 入口與相容性驗收依據

- Project 公開摘要的兩個入口匯入同一 Composition 與解析器，具有同一輸出投影。其定位使用 Owner 與 Project 流水號；測試須涵蓋最大合法編號、隱藏或不存在與公開標題。[用例測試](../../src/contexts/project/tests/application/project/read-public-container.test.ts) · [雙傳輸驗收](../../tests/browser/repositories.spec.ts)
- Project manage 的 HTTP 輸入直接解析命令，RPC 另檢查 subject 是否匹配工作階段。遷移需保存兩個 wire format 與 RPC 拒絕分支。[HTTP](../../src/routes/api/handlers/project/project/manage-project.http.server.ts) · [RPC](../../src/routes/functions/project/project/manage-project.functions.ts)
- Account manage-owners 將 last-owner 映射成 409。套用通用回應器前須保留該映射。[Adapter](../../src/routes/api/handlers/account/ownership/manage-owners.http.server.ts)
- 具名契約檢查由宣告向外尋找 Adapter；刪除最後一份宣告後，這項檢查就無從查起。應從正式入口反向查缺，並用「留下可執行入口、移除契約」的反例驗證。
- Scaffold 依契約接線定位唯一的 Composition。多個 RPC 無法唯一對應時停止，dry-run 與寫入採相同判定。既有 HTTP metadata 必須對應現存的 Route 和 Adapter，重跑不得補造缺失的接線。
- Rich Menu RPC 直接傳回 PNG Response；瀏覽器驗收逐位元讀取尺寸。排程入口使用服務密鑰，並以 503 表達尚有失敗事件。應以協定原有的輸入、授權與回應驗收這些入口。[PNG 驗收](../../tests/browser/rich-menu.spec.ts) · [排程驗收](../../tests/integration/retry-repository-events.test.ts)

### 已追查的雙傳輸用例

| 操作                | 呼叫鏈、授權與行為                                                                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project 公開摘要    | 訪客 Project route loader 經 UI 匯出呼叫 RPC；HTTP GET 從 ownerId、number 定位。兩者使用相同的 Composition，由 Application 判斷可見性，只回傳標題。私人與不存在共用 not-found；查詢無狀態轉移。 |
| Repository 公開摘要 | Repository route 經 UI 匯出呼叫 RPC；HTTP GET 共用同一 Composition。Application 同時檢查資源 ownerId 與可見性，只向訪客投影名稱，錯誤 Owner 與不可見均為 not-found。                            |

雙傳輸契約檢查比對兩個 Adapter 呼叫的 Composition 模組與匯出符號。即使 Schema 相同，改接另一個匯出也應拒絕。

### 複合入口分派清冊

每個解析器各占一列，查詢與命令分欄列出。兩種傳輸共用的動作只列一次。遷移時保留公開 HTTP 路徑、方法與成功狀態碼。Issue 與留言的資源路徑分別對應 create 與 comment。

| 解析器 | 資源 | Query | Command | 入口 | 執行路徑 | 授權與狀態 | 行為測試來源 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [account / manage-owners](../../src/contexts/account/contracts/operations/ownership/manage-owners.input.ts) | account / ownership | inspect | rename、delete、create、grant、remove、transfer | [HTTP](../../src/routes/api/handlers/account/ownership/manage-owners.http.server.ts) | [Composition](../../src/bootstrap/operations/account/ownership/manage-owners.server.ts) → [用例](../../src/contexts/account/application/commands/ownership/manage-owners.ts) → [Port](../../src/contexts/account/application/ports/out/ownership/manage-owners.ts) | inspect 經 Services 讀取；建立由 Services 驗證帳戶；其餘異動核對版本，Owner 變更交由 changeDirectOwners，保留最後一位 Owner 的拒絕。 | [manage-owners.test.ts](../../src/contexts/account/tests/application/ownership/manage-owners.test.ts) |
| [account / manage-teams](../../src/contexts/account/contracts/operations/team/manage-teams.input.ts) | account / team | — | affiliate、detach、set-parent、link、unlink、delete、create、rename | [HTTP](../../src/routes/api/handlers/account/team/manage-teams.http.server.ts) | [Composition](../../src/bootstrap/operations/account/team/manage-teams.server.ts) → [用例](../../src/contexts/account/application/commands/team/manage-teams.ts) → [Port](../../src/contexts/account/application/ports/out/team/manage-teams.ts) | 依帳戶授權和版本更新；建立與更換父團隊檢查所屬及循環；企業關聯另核對企業管理權。 | [manage-teams.test.ts](../../src/contexts/account/tests/application/team/manage-teams.test.ts) |
| [project / manage-issue-items](../../src/contexts/project/contracts/operations/project-item/manage-issue-items.contract.ts) | project / project-item | — | add、remove | [HTTP](../../src/routes/api/handlers/project/project-item/manage-issue-items.http.server.ts) + [RPC](../../src/routes/functions/project/project-item/manage-issue-items.functions.ts) | [Composition](../../src/bootstrap/operations/project/project-item/manage-issue-items.server.ts) → [用例](../../src/contexts/project/application/commands/project-item/manage-issue-items.ts) → [Port](../../src/contexts/project/application/ports/out/project-item/manage-issue-items.ts) | 具 Project 管理權；add 另驗證可讀來源 Issue，remove 使用 ProjectItem ID。 | [manage-issue-items.test.ts](../../src/contexts/project/tests/application/project-item/manage-issue-items.test.ts) |
| [project / manage-views](../../src/contexts/project/contracts/operations/project-view/manage-views.contract.ts) | project / project-view | — | create、delete、update | [RPC](../../src/routes/functions/project/project-view/manage-views.functions.ts) | [Composition](../../src/bootstrap/operations/project/project-view/manage-views.server.ts) → [用例](../../src/contexts/project/application/commands/project-view/manage-views.ts) → [Port](../../src/contexts/project/application/ports/out/project-view/manage-views.ts) | 比對 subject 與 Project 管理權；修改、移除使用版本。 | [manage-views.test.ts](../../src/contexts/project/tests/integration/project-view/manage-views.test.ts) |
| [project / manage-project](../../src/contexts/project/contracts/operations/project/manage-project.contract.ts) | project / project | — | close、reopen、delete、rename | [HTTP](../../src/routes/api/handlers/project/project/manage-project.http.server.ts) + [RPC](../../src/routes/functions/project/project/manage-project.functions.ts) | [Composition](../../src/bootstrap/operations/project/project/manage-project.server.ts) → [用例](../../src/contexts/project/application/commands/project/manage-project.ts) | 依個人或組織 Owner 寫入權；關閉及重開核對版本，重新命名驗證標題。 | [project-lifecycle.test.ts](../../src/contexts/project/tests/integration/project/project-lifecycle.test.ts) |
| [project / manage-repository-links](../../src/contexts/project/contracts/operations/repository-link/manage-repository-links.contract.ts) | project / repository-link | — | link、unlink | [RPC](../../src/routes/functions/project/repository-link/manage-repository-links.functions.ts) | [Composition](../../src/bootstrap/operations/project/repository-link/manage-repository-links.server.ts) → [用例](../../src/contexts/project/application/commands/repository-link/manage-repository-links.ts) → [Port](../../src/contexts/project/application/ports/out/repository-link/manage-repository-links.ts) | 比對 subject，查證 Repository Owner 及其管理權，由 Project 保存導覽關係。 | [manage-repository-links.test.ts](../../src/contexts/project/tests/integration/repository-link/manage-repository-links.test.ts) |
| [repository / manage-access](../../src/contexts/repository/contracts/operations/access/manage-access.input.ts) | repository / access | inspect-direct、inspect | grant-direct、revoke-direct、set-base、grant、revoke | [HTTP](../../src/routes/api/handlers/repository/access/manage-access.http.server.ts) | [Composition](../../src/bootstrap/operations/repository/access/manage-access.server.ts) → [用例](../../src/contexts/repository/application/commands/access/access-policy.ts) → [Port](../../src/contexts/repository/application/ports/out/access/manage-access.ts) | 相容入口分派具名用例：讀取政策、設定基礎權限、授予或撤銷團隊存取。 | [manage-access.test.ts](../../src/contexts/repository/tests/application/access/manage-access.test.ts), [repository-named-access.test.ts](../../tests/integration/repository-named-access.test.ts) |
| [repository / manage-discussions](../../src/contexts/repository/contracts/operations/discussion/manage-discussions.input.ts) | repository / discussion | — | create-category、start、create-issue、comment、answer、close、reopen、clear-answer | [RPC](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | [Composition](../../src/bootstrap/operations/repository/discussion/manage-discussions.server.ts) → [用例](../../src/contexts/repository/application/commands/discussion/manage-discussions.ts) → [Port](../../src/contexts/repository/application/ports/out/discussion/manage-discussions.ts) | 可讀者能發起與留言；其他動作須具管理權。回答須屬於對應討論。 | [manage-discussions.test.ts](../../src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts) |
| [content / write-file](../../src/contexts/content/contracts/operations/file/write-file.input.ts) | content / file | — | create、revise | [RPC](../../src/routes/functions/repository/file/write-file.functions.ts) | [Composition](../../src/bootstrap/operations/content/file/write-file.server.ts) → [用例](../../src/contexts/content/application/commands/file/write-file.ts) → [Port](../../src/contexts/content/application/ports/out/file/write-file.ts) | 具管理權；建立須有合法標題，改版須保留既有版本並處理衝突。 | [write-file.test.ts](../../src/contexts/content/tests/integration/file/write-file.test.ts) |
| [repository / manage-issue-evidence](../../src/contexts/repository/contracts/operations/issue/manage-issue-evidence.input.ts) | repository / issue | — | link、unlink | [RPC](../../src/routes/functions/repository/issue/manage-issue-evidence.functions.ts) | [Composition](../../src/bootstrap/operations/repository/issue/manage-issue-evidence.server.ts) → [用例](../../src/contexts/repository/application/commands/issue/manage-issue-evidence.ts) → [Port](../../src/contexts/repository/application/ports/out/issue/manage-issue-evidence.ts) | 具 Repository 管理權；Issue 引用同庫的固定檔案版本。 | [manage-issue-evidence.test.ts](../../src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts) |
| [repository / manage-issue-relations](../../src/contexts/repository/contracts/operations/issue/manage-issue-relations.input.ts) | repository / issue | — | link、unlink、reparent | [RPC](../../src/routes/functions/repository/issue/manage-issue-relations.functions.ts) | [Composition](../../src/bootstrap/operations/repository/issue/manage-issue-relations.server.ts) → [用例](../../src/contexts/repository/application/commands/issue-relation-graph/manage-issue-relations.ts) → [Port](../../src/contexts/repository/application/ports/out/issue-relation-graph/manage-issue-relations.ts) | 具來源管理權；sub-issue 另須目標管理權，寫入受循環與父項約束。 | [manage-issue-relations.test.ts](../../src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts) |
| [repository / manage-issue](../../src/contexts/repository/contracts/operations/issue/manage-issue.input.ts) | repository / issue | — | create、comment、reopen、assign、close | [HTTP](../../src/routes/api/handlers/repository/issue/manage-issue.http.server.ts) | [Composition](../../src/bootstrap/operations/repository/manage-issue.server.ts) → [用例](../../src/contexts/repository/application/commands/issue/manage-issue.ts) → [Port](../../src/contexts/repository/application/ports/out/issue/manage-issue.ts) | 可存取者可開議題、留言；變更狀態與指派須具管理權，指派另驗證對象資格。 | [manage-issue.test.ts](../../src/contexts/repository/tests/application/issue/manage-issue.test.ts) |
| [repository / manage-labels](../../src/contexts/repository/contracts/operations/label/manage-labels.input.ts) | repository / label | — | assign、unassign、create、delete、edit | [RPC](../../src/routes/functions/repository/label/manage-labels.functions.ts) | [Composition](../../src/bootstrap/operations/repository/label/manage-labels.server.ts) → [用例](../../src/contexts/repository/application/commands/label/manage-labels.ts) → [Port](../../src/contexts/repository/application/ports/out/label/manage-labels.ts) | 具 Repository 管理權；改名保留指派，刪除後移除投影。 | [manage-labels.test.ts](../../src/contexts/repository/tests/integration/label/manage-labels.test.ts) |
| [repository / manage-milestones](../../src/contexts/repository/contracts/operations/milestone/manage-milestones.input.ts) | repository / milestone | — | unassign、assign、create、delete、close、reopen、edit | [RPC](../../src/routes/functions/repository/milestone/manage-milestones.functions.ts) | [Composition](../../src/bootstrap/operations/repository/milestone/manage-milestones.server.ts) → [用例](../../src/contexts/repository/application/commands/milestone/manage-milestones.ts) → [Port](../../src/contexts/repository/application/ports/out/milestone/manage-milestones.ts) | 具 Repository 管理權；修改核對版本，指派另處理前一里程碑。 | [manage-milestones.test.ts](../../src/contexts/repository/tests/integration/milestone/manage-milestones.test.ts) |

Project manage 的 rename、delete、close、reopen 共用身分與 owner 寫入授權。rename 驗證標題；close／reopen 核對生命週期版本；delete 按 owner 快照移除。HTTP 與 RPC 均接 performProjectChange，RPC 額外比對 subject。保留既有 HTTP 路徑與 RPC 拒絕條件。

### 傳輸入口與意圖的雙向對照

按意圖前綴展開清冊。正式入口是現有接線，目標欄記錄傳輸選擇。Both（保留 HTTP）表示 UI 遷移時仍須支援公開 HTTP。破折號表示清冊未另列說明。同一表內重複的驗收來源只在首次出現時連結。

`pnpm check:contracts` 雙向核對正式入口與契約 ID。遷移須保留既有請求與回應格式及 `private, no-store` 等回應承諾。驗收來源只供追查，實際覆蓋以執行結果為準。

Account 的 `manage-owners/remove` 與 IAM 的 `change-owner-eligibility/revoke-owner` 已歸在同一意圖。兩者經同一 `ownershipServices.change` 核對操作者、版本、最後一位有效 Owner，保留 membership，僅從 directOwners 移除目標。兩個公開 URL 與各自的 action 值須維持相容，後續仍須統一直接 Owner 的狀態變換。移除成員還會改變 membership，單獨記錄。[Account 規則](../../src/contexts/account/domain/ownership/ownership.ts) · [IAM 規則](../../src/contexts/iam/domain/membership/owner-eligibility.ts) · [交易服務](../../src/contexts/account/application/services/ownership/ownership.ts)

<!-- operation-inventory -->

<details>
<summary>account</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| account/firebase.exchangeToken | 協定 | HTTP [POST /api/firebase-token](../../src/routes/api/firebase-token/route.ts) | 保留協定 | 原協定 | [account-session.spec.ts](../../tests/integration/account-session.spec.ts) |
| account/list-my-accounts | Query | HTTP [POST /api/account/list-my-accounts](../../src/routes/api/account/list-my-accounts/route.ts) | `account.directory.listMine` | Both（保留 HTTP） | [list-my-accounts.test.ts](../../src/contexts/account/tests/application/directory/list-my-accounts.test.ts) |
| account/ownership/manage-owners/createOrganization | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.organization.create` | Both（保留 HTTP） | [manage-owners.test.ts](../../src/contexts/account/tests/application/ownership/manage-owners.test.ts) |
| account/ownership/manage-owners/createEnterprise | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.enterprise.create` | Both（保留 HTTP） | `manage-owners.test.ts` |
| account/ownership/manage-owners/deleteOrganization | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.organization.delete` | HTTP | `manage-owners.test.ts` |
| account/ownership/manage-owners/deleteEnterprise | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.enterprise.delete` | HTTP | `manage-owners.test.ts` |
| account/ownership/manage-owners/grant | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.owner.grant` | HTTP | `manage-owners.test.ts` |
| account/ownership/manage-owners/inspectOrganization | Query | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.organization.inspect` | Both（保留 HTTP） | `manage-owners.test.ts` |
| account/ownership/manage-owners/inspectEnterprise | Query | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.enterprise.inspect` | Both（保留 HTTP） | `manage-owners.test.ts` |
| account/ownership/manage-owners/remove | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.owner.remove` | HTTP | `manage-owners.test.ts`、[change-owner-eligibility.test.ts](../../src/contexts/iam/tests/application/membership/change-owner-eligibility.test.ts) |
| account/ownership/manage-owners/renameOrganization | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.organization.rename` | Both（保留 HTTP） | `manage-owners.test.ts` |
| account/ownership/manage-owners/renameEnterprise | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.enterprise.rename` | Both（保留 HTTP） | `manage-owners.test.ts` |
| account/ownership/manage-owners/transfer | Command | HTTP [POST /api/account/manage-owners](../../src/routes/api/account/manage-owners/route.ts) | `account.owner.transfer` | HTTP | `manage-owners.test.ts` |
| account/profile/user-profile/delete | Command | HTTP [POST /api/user/profile](../../src/routes/api/user/profile/route.ts) | `account.profile.delete` | HTTP | [profile.spec.ts](../../tests/browser/profile.spec.ts) |
| account/profile/user-profile/rename | Command | HTTP [POST /api/user/profile](../../src/routes/api/user/profile/route.ts) | `account.profile.update` | Both（保留 HTTP） | `profile.spec.ts` |
| account/profile/user-profile/set-status | Command | HTTP [POST /api/user/profile](../../src/routes/api/user/profile/route.ts) | `account.profileStatus.set` | Both（保留 HTTP） | `profile.spec.ts` |
| account/profile/user-profile/clear-status | Command | HTTP [POST /api/user/profile](../../src/routes/api/user/profile/route.ts) | `account.profileStatus.clear` | Both（保留 HTTP） | `profile.spec.ts` |
| account/profile/user-profile/set-interface-locale | Command | HTTP [POST /api/user/profile](../../src/routes/api/user/profile/route.ts) | `account.profile.setInterfaceLocale` | Both（本人語言偏好） | [i18n.spec.ts](../../tests/browser/i18n.spec.ts) |
| account/read-account | Query | HTTP [POST /api/account/read-account](../../src/routes/api/account/read-account/route.ts) | `account.directory.read` | HTTP | [read-account.test.ts](../../src/contexts/account/tests/application/directory/read-account.test.ts) |
| account/resolve-username | Query | RPC [run](../../src/routes/functions/account/username/resolve-username.functions.ts) | `account.username.resolve` | RPC | [account-username.test.ts](../../tests/integration/account-username.test.ts) |
| account/list-addresses | Query | RPC [run](../../src/routes/functions/account/addresses/list-addresses.functions.ts) | `account.address.list` | RPC | [account-slug.test.ts](../../tests/integration/account-slug.test.ts) |
| account/read-username | Query | RPC [run](../../src/routes/functions/account/username/read-username.functions.ts) | `account.username.read` | RPC | `profile.spec.ts` |
| account/change-username | Command | RPC [run](../../src/routes/functions/account/username/change-username.functions.ts) | `account.username.change` | RPC | `profile.spec.ts` |
| account/read-governance | Query | RPC [run](../../src/routes/functions/account/governance/read-governance.functions.ts) | `account.governance.read` | RPC | [team-switcher.spec.ts](../../tests/browser/team-switcher.spec.ts) |
| account/slugs/read | Query | RPC [run](../../src/routes/functions/account/slugs/slugs.functions.ts) | `account.slug.read` | RPC | `account-slug.test.ts` |
| account/slugs/change | Command | RPC [run](../../src/routes/functions/account/slugs/slugs.functions.ts) | `account.slug.change` | RPC | `account-slug.test.ts` |
| account/slugs/resolve | Query | RPC [run](../../src/routes/functions/account/slugs/slugs.functions.ts) | `account.slug.resolve` | RPC | `account-slug.test.ts` |
| account/gists/list | Query | RPC [run](../../src/routes/functions/account/gists/gists.functions.ts) | `account.gist.list` | RPC | [驗收](../../tests/integration/account-gists-sponsors.test.ts) |
| account/gists/create | Command | RPC [run](../../src/routes/functions/account/gists/gists.functions.ts) | `account.gist.create` | RPC | `account-gists-sponsors.test.ts` |
| account/gists/edit | Command | RPC [run](../../src/routes/functions/account/gists/gists.functions.ts) | `account.gist.update` | RPC | `account-gists-sponsors.test.ts` |
| account/gists/delete | Command | RPC [run](../../src/routes/functions/account/gists/gists.functions.ts) | `account.gist.delete` | RPC | `account-gists-sponsors.test.ts` |
| account/sponsors/list | Query | RPC [run](../../src/routes/functions/account/sponsors/sponsors.functions.ts) | `account.sponsorPage.list` | RPC | `account-gists-sponsors.test.ts` |
| account/sponsors/publish | Command | RPC [run](../../src/routes/functions/account/sponsors/sponsors.functions.ts) | `account.sponsorPage.publish` | RPC | `account-gists-sponsors.test.ts` |
| account/sponsors/unpublish | Command | RPC [run](../../src/routes/functions/account/sponsors/sponsors.functions.ts) | `account.sponsorPage.unpublish` | RPC | `account-gists-sponsors.test.ts` |
| account/sponsors/listBookmarks | Query | RPC [run](../../src/routes/functions/account/sponsors/sponsors.functions.ts) | `account.sponsorBookmark.list` | 本人收藏，已下架的來源僅回傳識別 | `account-gists-sponsors.test.ts` |
| account/sponsors/bookmark | Command | RPC [run](../../src/routes/functions/account/sponsors/sponsors.functions.ts) | `account.sponsorBookmark.add` | 舊 save 請求的 `saved: true` 轉入收藏操作 | `account-gists-sponsors.test.ts` |
| account/sponsors/removeBookmark | Command | RPC [run](../../src/routes/functions/account/sponsors/sponsors.functions.ts) | `account.sponsorBookmark.remove` | 舊 save 請求的 `saved: false` 轉入移除收藏操作 | `account-gists-sponsors.test.ts` |
| account/read-public-profile | Query | RPC [run](../../src/routes/functions/account/profile/read-public-profile.functions.ts) | `account.profile.readPublic` | RPC | [read-public-profile.test.ts](../../src/contexts/account/tests/application/profile/read-public-profile.test.ts) |
| account/session.create | 協定 | HTTP [POST /api/firebase-session](../../src/routes/api/firebase-session/route.ts) | 保留協定 | 原協定 | `account-session.spec.ts` |
| account/session.end | 協定 | HTTP [DELETE /api/firebase-session](../../src/routes/api/firebase-session/route.ts) | 保留協定 | 原協定 | `account-session.spec.ts` |
| account/set-follow | Command | RPC [run](../../src/routes/functions/account/follow/set-follow.functions.ts) | 已接線 `account.profile.setFollow` | RPC | [set-follow.test.ts](../../src/contexts/account/tests/integration/follow/set-follow.test.ts) |
| account/team/manage-teams/affiliate | Command | HTTP [POST /api/account/manage-teams](../../src/routes/api/account/manage-teams/route.ts) | `account.enterpriseAffiliation.attach` | HTTP | [manage-teams.test.ts](../../src/contexts/account/tests/application/team/manage-teams.test.ts) |
| account/team/manage-teams/create | Command | HTTP [POST /api/account/manage-teams](../../src/routes/api/account/manage-teams/route.ts) | `account.team.create` | Both（保留 HTTP） | `manage-teams.test.ts` |
| account/team/manage-teams/delete | Command | HTTP [POST /api/account/manage-teams](../../src/routes/api/account/manage-teams/route.ts) | `account.team.delete` | Both（保留 HTTP） | `manage-teams.test.ts` |
| account/team/manage-teams/detach | Command | HTTP [POST /api/account/manage-teams](../../src/routes/api/account/manage-teams/route.ts) | `account.enterpriseAffiliation.detach` | HTTP | `manage-teams.test.ts` |
| account/team/manage-teams/link | Command | HTTP [POST /api/account/manage-teams](../../src/routes/api/account/manage-teams/route.ts) | `account.enterpriseTeamLink.create` | Both（保留 HTTP） | `manage-teams.test.ts` |
| account/team/manage-teams/rename | Command | HTTP [POST /api/account/manage-teams](../../src/routes/api/account/manage-teams/route.ts) | `account.team.rename` | Both（保留 HTTP） | `manage-teams.test.ts` |
| account/team/manage-teams/set-parent | Command | HTTP [POST /api/account/manage-teams](../../src/routes/api/account/manage-teams/route.ts) | `account.team.setParent` | Both（保留 HTTP） | `manage-teams.test.ts` |
| account/team/manage-teams/unlink | Command | HTTP [POST /api/account/manage-teams](../../src/routes/api/account/manage-teams/route.ts) | `account.enterpriseTeamLink.delete` | Both（保留 HTTP） | `manage-teams.test.ts` |
| account/all | Query | RPC [run](../../src/routes/functions/account/all/list-global-resources.functions.ts) | `explore.resources.listGlobal` | RPC | [全域資源規格](../design/global-resource-views.md) |
| account/search | Query | RPC [run](../../src/routes/functions/account/search/search-resources.functions.ts) | `explore.resources.search` | RPC | [search-resources.test.ts](../../src/contexts/account/tests/application/directory/search-resources.test.ts) |
| account/groupBinding/bind | Command | RPC [run](../../src/routes/functions/account/group-binding/manage-group-binding.functions.ts) | `interaction.groupBinding.bind` | RPC（既有 HTTP 相容入口保留） | [line-group-notifications.test.ts](../../tests/integration/line-group-notifications.test.ts) |
| account/groupBinding/inspect | Query | RPC [run](../../src/routes/functions/account/group-binding/manage-group-binding.functions.ts) | `interaction.groupBinding.inspect` | RPC（既有 HTTP 相容入口保留） | `line-group-notifications.test.ts` |
| account/groupBinding/remove | Command | RPC [run](../../src/routes/functions/account/group-binding/manage-group-binding.functions.ts) | `interaction.groupBinding.remove` | RPC（既有 HTTP 相容入口保留） | `line-group-notifications.test.ts` |
| account/groupBinding/set-state | Command | RPC [run](../../src/routes/functions/account/group-binding/manage-group-binding.functions.ts) | `interaction.groupBinding.setState` | RPC（既有 HTTP 相容入口保留） | `line-group-notifications.test.ts` |
| account/groupBinding/set-capability | Command | RPC [run](../../src/routes/functions/account/group-binding/manage-group-binding.functions.ts) | `interaction.groupBinding.setCapability` | RPC（既有 HTTP 相容入口保留） | `line-group-notifications.test.ts` |
| account/source-reminder/list | Query | RPC [run](../../src/routes/functions/account/reminder/source-reminder.functions.ts) | `notification.sourceReminder.list` | RPC | [source-reminder.test.ts](../../tests/integration/source-reminder.test.ts) |
| account/source-reminder/read | Query | RPC [run](../../src/routes/functions/account/reminder/source-reminder.functions.ts) | `notification.sourceReminder.read` | RPC | `source-reminder.test.ts` |
| account/source-reminder/subscribe | Command | RPC [run](../../src/routes/functions/account/reminder/source-reminder.functions.ts) | `notification.sourceReminder.subscribe` | RPC | `source-reminder.test.ts` |
| account/source-reminder/cancel | Command | RPC [run](../../src/routes/functions/account/reminder/source-reminder.functions.ts) | `notification.sourceReminder.cancel` | RPC | `source-reminder.test.ts` |
| account/source-reminder/mark | Command | RPC [run](../../src/routes/functions/account/reminder/source-reminder.functions.ts) | `notification.sourceReminder.mark` | RPC | `source-reminder.test.ts` |
| account/read-receipt/discussion-announcement-read/read | Query | RPC [run](../../src/routes/functions/account/read-receipt/discussion-announcement-read.functions.ts) | `notification.discussionAnnouncementRead.read` | RPC | [manage-discussions.test.ts](../../src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts) |
| account/read-receipt/discussion-announcement-read/mark | Command | RPC [run](../../src/routes/functions/account/read-receipt/discussion-announcement-read.functions.ts) | `notification.discussionAnnouncementRead.mark` | RPC | `manage-discussions.test.ts` |

</details>

<details>
<summary>iam</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| iam/compatibility/revoke-owner | Command | HTTP [POST /api/iam/change-owner-eligibility](../../src/routes/api/iam/change-owner-eligibility/route.ts) | 保留協定 | HTTP 相容別名，委派 account.owner.remove | [manage-owners.test.ts](../../src/contexts/account/tests/application/ownership/manage-owners.test.ts)、[change-owner-eligibility.test.ts](../../src/contexts/iam/tests/application/membership/change-owner-eligibility.test.ts) |
| iam/invitation/manage-invitation/accept | Command | RPC [manageInvitation](../../src/routes/functions/iam/invitation/manage-invitation.functions.ts) | `iam.invitation.accept` | RPC | [access-invitations.test.ts](../../tests/integration/access-invitations.test.ts) |
| iam/invitation/manage-invitation/createLink | Command | RPC [manageInvitation](../../src/routes/functions/iam/invitation/manage-invitation.functions.ts) | `iam.invitation.createLink` | RPC | `access-invitations.test.ts` |
| iam/invitation/read-invitations/governance | Query | RPC [listInvitations](../../src/routes/functions/iam/invitation/read-invitations.functions.ts) | `iam.invitation.governance` | RPC | `access-invitations.test.ts` |
| iam/invitation/read-invitations/inbox | Query | RPC [listInvitations](../../src/routes/functions/iam/invitation/read-invitations.functions.ts) | `iam.invitation.inbox` | RPC | `access-invitations.test.ts` |
| iam/invitation/manage-invitation/previewLink | Query | RPC [manageInvitation](../../src/routes/functions/iam/invitation/manage-invitation.functions.ts) | `iam.invitation.previewLink` | RPC | `access-invitations.test.ts` |
| iam/invitation/manage-invitation/redeemLink | Command | RPC [manageInvitation](../../src/routes/functions/iam/invitation/manage-invitation.functions.ts) | `iam.invitation.redeemLink` | RPC | `access-invitations.test.ts` |
| iam/invitation/manage-invitation/revoke | Command | RPC [manageInvitation](../../src/routes/functions/iam/invitation/manage-invitation.functions.ts) | `iam.invitation.revoke` | RPC | `access-invitations.test.ts` |
| iam/invitation/manage-invitation/send | Command | RPC [manageInvitation](../../src/routes/functions/iam/invitation/manage-invitation.functions.ts) | `iam.invitation.send` | RPC | `access-invitations.test.ts` |
| iam/membership/change-owner-eligibility/add-member | Command | HTTP [POST /api/iam/change-owner-eligibility](../../src/routes/api/iam/change-owner-eligibility/route.ts) | `iam.member.add` | Both（保留 HTTP） | `change-owner-eligibility.test.ts` |
| iam/membership/change-owner-eligibility/remove-member | Command | HTTP [POST /api/iam/change-owner-eligibility](../../src/routes/api/iam/change-owner-eligibility/route.ts) | `iam.member.remove` | Both（保留 HTTP） | `change-owner-eligibility.test.ts` |
| iam/read-members | Query | RPC [readMembers](../../src/routes/functions/iam/membership/read-members.functions.ts) | `iam.membership.list` | RPC | [team-membership.test.ts](../../tests/integration/team-membership.test.ts) |
| iam/membership/change-team-membership/grant | Command | HTTP [POST /api/iam/change-team-membership](../../src/routes/api/iam/change-team-membership/route.ts) | `iam.teamMembership.grant` | Both（保留 HTTP） | [change-team-membership.test.ts](../../src/contexts/iam/tests/application/membership/change-team-membership.test.ts) |
| iam/membership/change-team-membership/revoke | Command | HTTP [POST /api/iam/change-team-membership](../../src/routes/api/iam/change-team-membership/route.ts) | `iam.teamMembership.revoke` | Both（保留 HTTP） | `change-team-membership.test.ts` |

</details>

<details>
<summary>app</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| app/cron.retry | 協定 | HTTP [GET /api/internal/retry-repository-events](../../src/routes/api/internal/retry-repository-events/route.ts) | 保留協定 | 原協定 | [retry-repository-events.test.ts](../../tests/integration/retry-repository-events.test.ts) |
| app/richMenu.renderPng | 協定 | RPC [renderPng](../../src/routes/functions/rich-menu/render.functions.ts) | 保留協定 | 原協定 | [rich-menu.spec.ts](../../tests/browser/rich-menu.spec.ts) |
| app/webhook.receive | 協定 | HTTP [POST /api/line/webhook](../../src/routes/api/line/webhook/route.ts)、HTTP [POST /api/telegram/webhook](../../src/routes/api/telegram/webhook/route.ts) | 保留協定 | 原協定 | [webhook.test.ts](../../tests/integration/webhook.test.ts)、[telegram.test.ts](../../tests/contract/telegram.test.ts) |

</details>

<details>
<summary>repository</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| repository/browse | Query | RPC [run](../../src/routes/functions/repository/browse/browse-resources.functions.ts) | `explore.resources.browse` | RPC | [來源權限驗收](../../src/contexts/account/tests/application/directory/search-resources.test.ts) |
| repository/notice.setBatchState | Command | RPC [run](../../src/routes/functions/repository/inbox/set-notice-state.functions.ts) | 具契約 `notification.setNoticeState` | RPC | [notification-inbox.test.ts](../../tests/integration/notification-inbox.test.ts) |
| repository/notice.setState | Command | RPC [run](../../src/routes/functions/repository/inbox/set-notice-state.functions.ts) | 具契約 `notification.setNoticeState` | RPC | `notification-inbox.test.ts` |
| repository/read-inbox | Query | RPC [run](../../src/routes/functions/repository/inbox/read-inbox.functions.ts) | 具契約 `notification.inbox.read` | RPC | [read-inbox.test.ts](../../src/contexts/repository/tests/application/inbox/read-inbox.test.ts) |
| repository/access/manage-access/grant | Command | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.teamGrant.grant` | Both（保留 HTTP） | [manage-access.test.ts](../../src/contexts/repository/tests/application/access/manage-access.test.ts) |
| repository/access/manage-access/grant-direct | Command | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.directAccess.grant` | Both（保留 HTTP） | `manage-access.test.ts` |
| repository/access/manage-access/inspect | Query | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.accessPolicy.read` | Both（保留 HTTP） | `manage-access.test.ts` |
| repository/access/manage-access/inspect-direct | Query | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.directAccess.read` | Both（保留 HTTP） | `manage-access.test.ts` |
| repository/access/manage-access/set-role | Command | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.directRole.set` | Both（保留 HTTP） | `manage-access.test.ts` |
| repository/access/manage-access/inspect-people | Query | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.people.read` | Both（保留 HTTP） | `manage-access.test.ts` |
| repository/access/manage-access/revoke | Command | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.teamGrant.revoke` | Both（保留 HTTP） | `manage-access.test.ts` |
| repository/access/manage-access/revoke-direct | Command | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.directAccess.revoke` | Both（保留 HTTP） | `manage-access.test.ts` |
| repository/access/manage-access/set-base | Command | HTTP [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access/route.ts) | `repository.basePermission.set` | Both（保留 HTTP） | `manage-access.test.ts` |
| repository/actionRun/list | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId}](../../src/routes/api/repositories/%24ownerId/%24repositoryId/actions/runs/%7B-%24runId%7D/route.ts) | `repository.actionRun.list` | Both（保留 HTTP） | [issue-achievement.test.ts](../../tests/integration/issue-achievement.test.ts) |
| repository/actionRun/read | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId}](../../src/routes/api/repositories/%24ownerId/%24repositoryId/actions/runs/%7B-%24runId%7D/route.ts) | `repository.actionRun.read` | Both（保留 HTTP） | `issue-achievement.test.ts` |
| repository/activity/repository-activity/checkIn | Command | RPC [repositoryActivity](../../src/routes/functions/repository/activity/repository-activity.functions.ts) | `repository.activity.checkIn` | RPC | [activity.test.ts](../../tests/integration/activity.test.ts) |
| repository/activity/repository-activity/checkOut | Command | RPC [repositoryActivity](../../src/routes/functions/repository/activity/repository-activity.functions.ts) | `repository.activity.checkOut` | RPC | `activity.test.ts` |
| repository/activity/repository-activity/list | Query | RPC [repositoryActivity](../../src/routes/functions/repository/activity/repository-activity.functions.ts) | `repository.activity.list` | RPC | `activity.test.ts` |
| repository/subscription.read | Query | RPC [run](../../src/routes/functions/repository/subscription/read-subscription.functions.ts) | `notification.subscription.read` | RPC | [subscription.test.ts](../../tests/integration/subscription.test.ts) |
| repository/subscription.set | Command | RPC [run](../../src/routes/functions/repository/subscription/set-subscription.functions.ts) | `notification.subscription.set` | RPC | `subscription.test.ts` |
| repository/activity/repository-activity/participation | Query | RPC [repositoryActivity](../../src/routes/functions/repository/activity/repository-activity.functions.ts) | `repository.activity.participation` | RPC | `activity.test.ts` |
| repository/contribution.details | Query | RPC [readDetails](../../src/routes/functions/repository/contribution/read-contribution-details.functions.ts) | `repository.contribution.details` | RPC | [read-contributions.test.ts](../../src/contexts/repository/tests/integration/contribution/read-contributions.test.ts) |
| repository/contribution.contributors | Query | RPC [readContributors](../../src/routes/functions/repository/contribution/read-contributors.functions.ts) | `repository.contribution.contributors` | RPC | `read-contributions.test.ts` |
| repository/contribution.summary | Query | RPC [readSummary](../../src/routes/functions/repository/contribution/read-contribution-summary.functions.ts) | `repository.contribution.summary` | RPC | `read-contributions.test.ts` |
| repository/create-repository | Command | HTTP [POST /api/repository/](../../src/routes/api/repository/index.ts) | `repository.repository.create` | Both（保留 HTTP） | [repository-lifecycle.test.ts](../../tests/integration/repository-lifecycle.test.ts) |
| repository/discussion/read-discussions/list | Query | RPC [run](../../src/routes/functions/repository/discussion/read-discussions.functions.ts) | `repository.discussion.list` | RPC | [read-discussions.test.ts](../../src/contexts/repository/tests/application/discussion/read-discussions.test.ts) |
| repository/discussion/read-discussions/read | Query | RPC [run](../../src/routes/functions/repository/discussion/read-discussions.functions.ts) | `repository.discussion.read` | RPC | `read-discussions.test.ts` |
| repository/discussion/manage-discussions/answer | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionAnswer.set` | RPC | [manage-discussions.test.ts](../../src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts) |
| repository/discussion/manage-discussions/clear-answer | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionAnswer.clear` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/close | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussion.close` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/comment | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionComment.create` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/edit-comment | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionComment.update` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/delete-comment | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionComment.delete` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/moderate-comment | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionComment.moderate` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/add-reaction | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionCommentReaction.add` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/remove-reaction | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionCommentReaction.remove` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/create-category | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionCategory.create` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/create-issue | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussion.createIssue` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/reopen | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussion.reopen` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/revise-announcement | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionAnnouncement.revise` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/withdraw-announcement | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussionAnnouncement.withdraw` | RPC | `manage-discussions.test.ts` |
| repository/discussion/manage-discussions/start | Command | RPC [run](../../src/routes/functions/repository/discussion/manage-discussions.functions.ts) | `repository.discussion.create` | RPC | `manage-discussions.test.ts` |
| repository/issue.detail | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/issues/$issueNumber](../../src/routes/api/repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/route.ts) | `repository.issue.detail` | Both（保留 HTTP） | [list-issues.test.ts](../../src/contexts/repository/tests/application/issue/list-issues.test.ts) |
| repository/issue.list | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/issues/](../../src/routes/api/repositories/%24ownerId/%24repositoryId/issues/index.ts) | `repository.issue.list` | Both（保留 HTTP） | `list-issues.test.ts` |
| repository/issue/manage-issue-evidence/link | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-evidence.functions.ts) | `repository.issueEvidence.link` | RPC | [manage-issue-evidence.test.ts](../../src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts) |
| repository/issue/manage-issue-evidence/unlink | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-evidence.functions.ts) | `repository.issueEvidence.unlink` | RPC | `manage-issue-evidence.test.ts` |
| repository/issue/manage-issue-relations/linkSubIssue | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-relations.functions.ts) | `repository.subIssue.link` | RPC | [manage-issue-relations.test.ts](../../src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts) |
| repository/issue/manage-issue-relations/linkDependency | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-relations.functions.ts) | `repository.issueDependency.link` | RPC | `manage-issue-relations.test.ts` |
| repository/issue/manage-issue-relations/reparent | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-relations.functions.ts) | `repository.subIssue.reparent` | RPC | `manage-issue-relations.test.ts` |
| repository/issue/manage-issue-relations/unlinkSubIssue | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-relations.functions.ts) | `repository.subIssue.unlink` | RPC | `manage-issue-relations.test.ts` |
| repository/issue/manage-issue-relations/unlinkDependency | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-relations.functions.ts) | `repository.issueDependency.unlink` | RPC | `manage-issue-relations.test.ts` |
| repository/issue/manage-issue/assign | Command | HTTP [PATCH /api/repositories/$ownerId/$repositoryId/issues/$issueNumber](../../src/routes/api/repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/route.ts) | `repository.issue.assign` | Both（保留 HTTP） | [manage-issue.test.ts](../../src/contexts/repository/tests/application/issue/manage-issue.test.ts) |
| repository/issue/manage-issue/close | Command | HTTP [PATCH /api/repositories/$ownerId/$repositoryId/issues/$issueNumber](../../src/routes/api/repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/route.ts) | `repository.issue.close` | Both（保留 HTTP） | `manage-issue.test.ts` |
| repository/issue/manage-issue/comment | Command | HTTP [POST /api/repositories/$ownerId/$repositoryId/issues/$issueNumber/comments](../../src/routes/api/repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/comments/route.ts) | `repository.issue.comment` | Both（保留 HTTP） | `manage-issue.test.ts` |
| repository/issue/manage-issue-comments/edit-comment | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-comments.functions.ts) | `repository.issueComment.update` | RPC | [discussion-issue-contract.test.ts](../../tests/integration/discussion-issue-contract.test.ts) |
| repository/issue/manage-issue-comments/delete-comment | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-comments.functions.ts) | `repository.issueComment.delete` | RPC | `discussion-issue-contract.test.ts` |
| repository/issue/manage-issue-comments/moderate-comment | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-comments.functions.ts) | `repository.issueComment.moderate` | RPC | `discussion-issue-contract.test.ts` |
| repository/issue/manage-issue-comments/add-reaction | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-comments.functions.ts) | `repository.issueCommentReaction.add` | RPC | `discussion-issue-contract.test.ts` |
| repository/issue/manage-issue-comments/remove-reaction | Command | RPC [run](../../src/routes/functions/repository/issue/manage-issue-comments.functions.ts) | `repository.issueCommentReaction.remove` | RPC | `discussion-issue-contract.test.ts` |
| repository/issue/manage-issue/create | Command | HTTP [POST /api/repositories/$ownerId/$repositoryId/issues/](../../src/routes/api/repositories/%24ownerId/%24repositoryId/issues/index.ts) | `repository.issue.create` | Both（保留 HTTP） | `manage-issue.test.ts` |
| repository/issue/manage-issue/reopen | Command | HTTP [PATCH /api/repositories/$ownerId/$repositoryId/issues/$issueNumber](../../src/routes/api/repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/route.ts) | `repository.issue.reopen` | Both（保留 HTTP） | `manage-issue.test.ts` |
| repository/issue/manage-issue/edit | Command | HTTP [PATCH /api/repositories/$ownerId/$repositoryId/issues/$issueNumber](../../src/routes/api/repositories/%24ownerId/%24repositoryId/issues/%24issueNumber/route.ts) | `repository.issue.edit` | Both（保留 HTTP） | `manage-issue.test.ts` |
| repository/issueTemplate.recognizeUpload | 協定 | RPC [run](../../src/routes/functions/repository/issue/recognize-issue-template.functions.ts) | 保留協定 | 原協定 | [external-tools.spec.ts](../../tests/browser/external-tools.spec.ts) |
| repository/label/manage-labels/assign | Command | RPC [run](../../src/routes/functions/repository/label/manage-labels.functions.ts) | `repository.labelAssignment.create` | RPC | [manage-labels.test.ts](../../src/contexts/repository/tests/integration/label/manage-labels.test.ts) |
| repository/label/manage-labels/create | Command | RPC [run](../../src/routes/functions/repository/label/manage-labels.functions.ts) | `repository.label.create` | RPC | `manage-labels.test.ts` |
| repository/label/manage-labels/delete | Command | RPC [run](../../src/routes/functions/repository/label/manage-labels.functions.ts) | `repository.label.delete` | RPC | `manage-labels.test.ts` |
| repository/label/manage-labels/edit | Command | RPC [run](../../src/routes/functions/repository/label/manage-labels.functions.ts) | `repository.label.update` | RPC | `manage-labels.test.ts` |
| repository/label/manage-labels/unassign | Command | RPC [run](../../src/routes/functions/repository/label/manage-labels.functions.ts) | `repository.labelAssignment.delete` | RPC | `manage-labels.test.ts` |
| repository/list-repositories | Query | HTTP [GET /api/repository/](../../src/routes/api/repository/index.ts)、RPC [readRepositoryList](../../src/routes/functions/repository/repository/list-repositories.functions.ts) | `repository.repository.list` | Both | [repositories.spec.ts](../../tests/browser/repositories.spec.ts) |
| repository/milestone/manage-milestones/assign | Command | RPC [run](../../src/routes/functions/repository/milestone/manage-milestones.functions.ts) | `repository.milestoneAssignment.create` | RPC | [manage-milestones.test.ts](../../src/contexts/repository/tests/integration/milestone/manage-milestones.test.ts) |
| repository/milestone/manage-milestones/close | Command | RPC [run](../../src/routes/functions/repository/milestone/manage-milestones.functions.ts) | `repository.milestone.close` | RPC | `manage-milestones.test.ts` |
| repository/milestone/manage-milestones/create | Command | RPC [run](../../src/routes/functions/repository/milestone/manage-milestones.functions.ts) | `repository.milestone.create` | RPC | `manage-milestones.test.ts` |
| repository/milestone/manage-milestones/delete | Command | RPC [run](../../src/routes/functions/repository/milestone/manage-milestones.functions.ts) | `repository.milestone.delete` | RPC | `manage-milestones.test.ts` |
| repository/milestone/manage-milestones/edit | Command | RPC [run](../../src/routes/functions/repository/milestone/manage-milestones.functions.ts) | `repository.milestone.update` | RPC | `manage-milestones.test.ts` |
| repository/milestone/manage-milestones/reopen | Command | RPC [run](../../src/routes/functions/repository/milestone/manage-milestones.functions.ts) | `repository.milestone.reopen` | RPC | `manage-milestones.test.ts` |
| repository/milestone/manage-milestones/unassign | Command | RPC [run](../../src/routes/functions/repository/milestone/manage-milestones.functions.ts) | `repository.milestoneAssignment.delete` | RPC | `manage-milestones.test.ts` |
| repository/location/read | Query | RPC [readRepositoryLocation](../../src/routes/functions/repository/location/read-location.functions.ts) | 具契約 `repository.location.read` | RPC | [location.test.ts](../../src/contexts/repository/tests/contracts/location/location.test.ts) |
| repository/read-actions-usage | Query | RPC [readActionsUsage](../../src/routes/functions/repository/actions/read-actions-usage.functions.ts) | 具契約 `repository.read-actions-usage` | RPC | [read-actions-usage.test.ts](../../src/contexts/repository/tests/contracts/actions/read-actions-usage.test.ts) |
| repository/read-labels | Query | RPC [run](../../src/routes/functions/repository/label/read-labels.functions.ts) | `repository.label.list` | RPC | [read-labels.test.ts](../../src/contexts/repository/tests/application/label/read-labels.test.ts) |
| repository/read-milestones | Query | RPC [run](../../src/routes/functions/repository/milestone/read-milestones.functions.ts) | `repository.milestone.list` | RPC | [read-milestones.test.ts](../../src/contexts/repository/tests/application/milestone/read-milestones.test.ts) |
| repository/read-public-container | Query | HTTP [GET /api/repository/read-public-container](../../src/routes/api/repository/read-public-container/route.ts)、RPC [run](../../src/routes/functions/repository/repository/read-public-container.functions.ts) | 具契約 `repository.readPublicRepositorySummary` | Both | [read-public-container.test.ts](../../src/contexts/repository/tests/contracts/repository/read-public-container.test.ts) |
| repository/read-pulse | Query | RPC [readPulse](../../src/routes/functions/repository/pulse/read-pulse.functions.ts) | `repository.pulse.read` | RPC | [read-pulse.test.ts](../../src/contexts/repository/tests/integration/pulse/read-pulse.test.ts) |
| repository/rename-wiki | Command | RPC [run](../../src/routes/functions/repository/wiki/rename-wiki.functions.ts) | 已接線 `repository.wiki.rename` | RPC | [rename-wiki.test.ts](../../src/contexts/repository/tests/integration/wiki/rename-wiki.test.ts) |
| repository/repository/manage-repository/archive | Command | HTTP [POST /api/repository/manage](../../src/routes/api/repository/manage/route.ts) | `repository.repository.archive` | Both（保留 HTTP） | `repository-lifecycle.test.ts` |
| repository/repository/manage-repository/delete | Command | HTTP [POST /api/repository/manage](../../src/routes/api/repository/manage/route.ts) | `repository.repository.delete` | Both（保留 HTTP） | `repository-lifecycle.test.ts` |
| repository/repository.popular | Query | RPC [readPopularRepositories](../../src/routes/functions/repository/repository/read-popular-repositories.functions.ts) | `repository.repository.popular` | RPC | [set-star.test.ts](../../src/contexts/repository/tests/integration/star/set-star.test.ts) |
| repository/repository/manage-repository/rename | Command | HTTP [POST /api/repository/manage](../../src/routes/api/repository/manage/route.ts) | `repository.repository.rename` | Both（保留 HTTP） | `repository-lifecycle.test.ts` |
| repository/repository.rows | Query | RPC [readRepositoryRows](../../src/routes/functions/repository/repository/read-repository-rows.functions.ts) | `repository.repository.rows` | RPC | `set-star.test.ts` |
| repository/repository/manage-repository/set-address | Command | HTTP [POST /api/repository/manage](../../src/routes/api/repository/manage/route.ts) | `repository.repository.setAddress` | Both（保留 HTTP） | [repository-address.spec.ts](../../tests/browser/repository-address.spec.ts) |
| repository/repository/manage-repository/set-description | Command | HTTP [POST /api/repository/manage](../../src/routes/api/repository/manage/route.ts) | `repository.repository.setDescription` | Both（保留 HTTP） | `repositories.spec.ts` |
| repository/repository/manage-repository/unarchive | Command | HTTP [POST /api/repository/manage](../../src/routes/api/repository/manage/route.ts) | `repository.repository.unarchive` | Both（保留 HTTP） | `repository-lifecycle.test.ts` |
| repository/revise-wiki | Command | RPC [run](../../src/routes/functions/repository/wiki/revise-wiki.functions.ts) | 已接線 `repository.wiki.revise` | RPC | [revise-wiki.test.ts](../../src/contexts/repository/tests/integration/wiki/revise-wiki.test.ts) |
| repository/set-visibility | Command | RPC [run](../../src/routes/functions/repository/repository/set-visibility.functions.ts) | 已接線 `repository.repository.setVisibility` | RPC | [set-visibility.test.ts](../../src/contexts/repository/tests/integration/repository/set-visibility.test.ts) |
| repository/star/read-stars/list | Query | RPC [run](../../src/routes/functions/repository/star/read-stars.functions.ts) | `repository.star.list` | RPC | `set-star.test.ts` |
| repository/star.set | Command | RPC [run](../../src/routes/functions/repository/star/set-star.functions.ts) | `repository.star.set` | RPC | `set-star.test.ts` |
| repository/star/read-stars/summary | Query | RPC [run](../../src/routes/functions/repository/star/read-stars.functions.ts) | `repository.star.summary` | RPC | `set-star.test.ts` |
| repository/star/update-star-list/create | Command | RPC [updateList](../../src/routes/functions/repository/star/update-star-list.functions.ts) | `repository.starList.create` | RPC | `set-star.test.ts` |
| repository/starList.names | Query | RPC [readLists](../../src/routes/functions/repository/star/read-star-lists.functions.ts) | `repository.starList.names` | RPC | `set-star.test.ts` |
| repository/star/update-star-list/setMembership | Command | RPC [updateList](../../src/routes/functions/repository/star/update-star-list.functions.ts) | `repository.starList.setMembership` | RPC | `set-star.test.ts` |
| repository/transfer-repository | Command | RPC [run](../../src/routes/functions/repository/repository/transfer-repository.functions.ts) | `repository.repository.transfer` | RPC | [transfer-repository.test.ts](../../src/contexts/repository/tests/integration/repository/transfer-repository.test.ts) |
| repository/wiki/read-wiki/list | Query | RPC [run](../../src/routes/functions/repository/wiki/read-wiki.functions.ts) | `repository.wiki.list` | RPC | [read-wiki.test.ts](../../src/contexts/repository/tests/application/wiki/read-wiki.test.ts) |
| repository/wiki/read-wiki/read | Query | RPC [run](../../src/routes/functions/repository/wiki/read-wiki.functions.ts) | `repository.wiki.read` | RPC | `read-wiki.test.ts` |
| repository/wiki/read-wiki/revision | Query | RPC [run](../../src/routes/functions/repository/wiki/read-wiki.functions.ts) | `repository.wiki.revision` | RPC | `read-wiki.test.ts` |
| repository/issue/follow-up/read | Query | HTTP [POST /api/automation/follow-ups](../../src/routes/api/automation/follow-ups/route.ts) | `automation.followUp.read` | — | — |
| repository/issue/follow-up/run | Command | HTTP [POST /api/automation/follow-ups](../../src/routes/api/automation/follow-ups/route.ts) | `automation.followUp.run` | — | — |
| repository/version-control/initialize | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.versionControl.initialize` | RPC | [version-control.test.ts](../../src/contexts/repository/tests/integration/version-control/version-control.test.ts) |
| repository/version-control/create-branch | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.branch.create` | RPC | `version-control.test.ts` |
| repository/version-control/push | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.branch.push` | RPC | `version-control.test.ts` |
| repository/version-control/fork | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.fork.create` | RPC | `version-control.test.ts` |
| repository/version-control/create-pull | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.create` | RPC | `version-control.test.ts` |
| repository/version-control/close-pull | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.close` | RPC | `version-control.test.ts` |
| repository/version-control/merge-pull | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.merge` | RPC | `version-control.test.ts` |
| repository/version-control/read | Query | RPC [run](../../src/routes/functions/repository/version-control/read-version-control.functions.ts) | `repository.versionControl.read` | RPC | `version-control.test.ts` |
| repository/insights/await-change | Query | RPC [run](../../src/routes/functions/repository/insights/await-change.functions.ts) | `repository.insights.awaitChange` | RPC | [授權與重讀](../../tests/integration/repository-change-signal.test.ts) |
| repository/insights/community | Query | RPC [run](../../src/routes/functions/repository/insights/read-source-insights.functions.ts) | `repository.community.insights` | RPC | [source-insights.test.ts](../../src/contexts/repository/tests/integration/insights/source-insights.test.ts) |
| repository/insights/traffic | Query | RPC [run](../../src/routes/functions/repository/insights/read-source-insights.functions.ts) | `repository.traffic.read` | RPC | `source-insights.test.ts` |
| repository/insights/dependency | Query | RPC [run](../../src/routes/functions/repository/insights/read-source-insights.functions.ts) | `repository.dependency.read` | RPC | `source-insights.test.ts` |
| repository/insights/actions | Query | RPC [run](../../src/routes/functions/repository/insights/read-source-insights.functions.ts) | `repository.actionRun.metrics` | RPC | `source-insights.test.ts` |
| repository/insights/observe | Command | RPC [run](../../src/routes/functions/repository/traffic/observe-visit.functions.ts) | `repository.traffic.observe` | RPC | `source-insights.test.ts` |
| repository/version-control/rename-branch | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.branch.rename` | RPC | `version-control.test.ts` |
| repository/version-control/delete-branch | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.branch.delete` | RPC | `version-control.test.ts` |
| repository/version-control/set-default-branch | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.branch.setDefault` | RPC | `version-control.test.ts` |
| repository/version-control/protect-branch | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.branch.setProtection` | RPC | `version-control.test.ts` |
| repository/version-control/create-tag | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.tag.create` | RPC | `version-control.test.ts` |
| repository/version-control/delete-tag | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.tag.delete` | RPC | `version-control.test.ts` |
| repository/version-control/sync-fork | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.fork.sync` | RPC | `version-control.test.ts` |
| repository/version-control/request-review | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.requestReview` | RPC | `version-control.test.ts` |
| repository/version-control/remove-review-request | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.removeReviewRequest` | RPC | `version-control.test.ts` |
| repository/version-control/submit-review | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.submitReview` | RPC | `version-control.test.ts` |
| repository/version-control/dismiss-review | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.dismissReview` | RPC | `version-control.test.ts` |
| repository/version-control/comment-pull | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.comment` | RPC | `version-control.test.ts` |
| repository/version-control/update-pull | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.update` | RPC | `version-control.test.ts` |
| repository/version-control/reopen-pull | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.reopen` | RPC | `version-control.test.ts` |
| repository/version-control/refresh-pull | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.refresh` | RPC | `version-control.test.ts` |
| repository/version-control/update-pull-branch | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.pullRequest.updateBranch` | RPC | `version-control.test.ts` |
| repository/version-control/set-topics | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.repository.setTopics` | RPC | `version-control.test.ts` |
| repository/version-control/set-properties | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.repository.setProperties` | RPC | `version-control.test.ts` |
| repository/version-control/set-template | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.repository.setTemplate` | RPC | `version-control.test.ts` |
| repository/version-control/generate-template | Command | RPC [run](../../src/routes/functions/repository/version-control/manage-version-control.functions.ts), HTTP [POST /api/repositories/$ownerId/$repositoryId/version-control](../../src/routes/api/repositories/$ownerId/$repositoryId/version-control/route.ts) | `repository.repository.generate` | RPC | `version-control.test.ts` |
| repository/actions/manual/dispatch | Command | HTTP [POST /api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/dispatches](../../src/routes/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/dispatches/route.ts) | `repository.workflow.dispatch` | RPC | [manual-workflow.test.ts](../../src/contexts/repository/tests/integration/actions/manual-workflow.test.ts) |
| repository/actions/manual/enable | Command | HTTP [PUT /api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/enable](../../src/routes/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/enable/route.ts) | `repository.workflow.enable` | RPC | `manual-workflow.test.ts` |
| repository/actions/manual/disable | Command | HTTP [PUT /api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/disable](../../src/routes/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/disable/route.ts) | `repository.workflow.disable` | RPC | `manual-workflow.test.ts` |
| repository/actions/manual/cancel | Command | HTTP [POST /api/repositories/$ownerId/$repositoryId/actions/runs/$runId/cancel](../../src/routes/api/repositories/$ownerId/$repositoryId/actions/runs/$runId/cancel/route.ts) | `repository.actionRun.cancel` | RPC | `manual-workflow.test.ts` |
| repository/actions/manual/rerun | Command | HTTP [POST /api/repositories/$ownerId/$repositoryId/actions/runs/$runId/rerun](../../src/routes/api/repositories/$ownerId/$repositoryId/actions/runs/$runId/rerun/route.ts) | `repository.actionRun.rerun` | RPC | `manual-workflow.test.ts` |
| repository/actions/manual/configureTriggers | Command | RPC [run](../../src/routes/functions/repository/actions/configure-workflow-triggers.functions.ts) | `repository.workflow.configureTriggers` | RPC | `manual-workflow.test.ts` |
| repository/actions/manual/read | Query | RPC [run](../../src/routes/functions/repository/actions/read-manual-workflow.functions.ts), HTTP [GET /api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory](../../src/routes/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/route.ts) | `repository.workflow.read` | RPC | `manual-workflow.test.ts` |
| repository/version-control/list-branches | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/branches](../../src/routes/api/repositories/$ownerId/$repositoryId/branches/route.ts) | `repository.branch.list` | REST | [repository-versions.spec.ts](../../tests/e2e/repository-versions.spec.ts) |
| repository/version-control/read-branch | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/branches/$branch](../../src/routes/api/repositories/$ownerId/$repositoryId/branches/$branch/route.ts) | `repository.branch.read` | REST | `repository-versions.spec.ts` |
| repository/version-control/list-tags | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/tags](../../src/routes/api/repositories/$ownerId/$repositoryId/tags/route.ts) | `repository.tag.list` | REST | `repository-versions.spec.ts` |
| repository/version-control/list-commits | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/commits](../../src/routes/api/repositories/$ownerId/$repositoryId/commits/route.ts) | `repository.commit.list` | REST | `repository-versions.spec.ts` |
| repository/version-control/read-commit | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/commits/$ref](../../src/routes/api/repositories/$ownerId/$repositoryId/commits/$ref/route.ts) | `repository.commit.read` | REST | `repository-versions.spec.ts` |
| repository/version-control/compare-commits | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/compare/$basehead](../../src/routes/api/repositories/$ownerId/$repositoryId/compare/$basehead/route.ts) | `repository.commit.compare` | REST | `repository-versions.spec.ts` |
| repository/version-control/list-forks | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/forks](../../src/routes/api/repositories/$ownerId/$repositoryId/forks/route.ts) | `repository.fork.list` | REST | `repository-versions.spec.ts` |
| repository/version-control/list-pulls | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/pulls](../../src/routes/api/repositories/$ownerId/$repositoryId/pulls/route.ts) | `repository.pullRequest.list` | REST | `repository-versions.spec.ts` |
| repository/version-control/read-pull | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/pulls/$pullNumber](../../src/routes/api/repositories/$ownerId/$repositoryId/pulls/$pullNumber/route.ts) | `repository.pullRequest.read` | REST | `repository-versions.spec.ts` |
| repository/version-control/read-content | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/contents/$resourceId](../../src/routes/api/repositories/$ownerId/$repositoryId/contents/$resourceId/route.ts) | `repository.versionContent.read` | REST | `repository-versions.spec.ts` |
| repository/version-control/read-topics | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/topics](../../src/routes/api/repositories/$ownerId/$repositoryId/topics/route.ts) | `repository.repository.topics` | REST | `repository-versions.spec.ts` |
| repository/version-control/read-properties | Query | HTTP [GET /api/repositories/$ownerId/$repositoryId/properties/values](../../src/routes/api/repositories/$ownerId/$repositoryId/properties/values/route.ts) | `repository.repository.properties` | REST | `repository-versions.spec.ts` |

</details>

<details>
<summary>project</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| project/convert-draft-issue | Command | RPC [run](../../src/routes/functions/project/project-item/convert-draft-issue.functions.ts) | 已接線 `project.projectItem.convertDraftIssue` | RPC | [convert-draft-issue.test.ts](../../src/contexts/project/tests/integration/project-item/convert-draft-issue.test.ts) |
| project/create-draft-issue | Command | RPC [run](../../src/routes/functions/project/project-item/create-draft-issue.functions.ts) | 已接線 `project.projectItem.createDraftIssue` | RPC | [create-draft-issue.test.ts](../../src/contexts/project/tests/integration/project-item/create-draft-issue.test.ts) |
| project/project-item/manage-draft/edit | Command | RPC [run](../../src/routes/functions/project/project-item/manage-draft.functions.ts) | 已接線 `project.projectItem.editDraft` | RPC | `create-draft-issue.test.ts` |
| project/project-item/manage-draft/delete | Command | RPC [run](../../src/routes/functions/project/project-item/manage-draft.functions.ts) | 已接線 `project.projectItem.deleteDraft` | RPC | `create-draft-issue.test.ts` |
| project/create-project | Command | HTTP [POST /api/project/create-project](../../src/routes/api/project/create-project/route.ts)、RPC [submitCreateProject](../../src/routes/functions/project/project/create-project.functions.ts) | 已接線 `project.project.create` | Both | [projects.spec.ts](../../tests/browser/projects.spec.ts) |
| project/list-my-projects | Query | HTTP [POST /api/project/list-my-projects](../../src/routes/api/project/list-my-projects/route.ts)、RPC [run](../../src/routes/functions/project/project/list-my-projects.functions.ts) | 已接線 `project.project.listOwned` | Both | [list-my-projects.test.ts](../../src/contexts/project/tests/integration/project/list-my-projects.test.ts) |
| project/project-field/manage-fields/create | Command | RPC [run](../../src/routes/functions/project/project-field/manage-fields.functions.ts) | 已接線 `project.field.create` | RPC | [manage-fields.test.ts](../../src/contexts/project/tests/integration/project-field/manage-fields.test.ts) |
| project/project-field/manage-fields/setValue | Command | RPC [run](../../src/routes/functions/project/project-field/manage-fields.functions.ts) | 已接線 `project.field.setValue` | RPC | `manage-fields.test.ts` |
| project/project-field/manage-fields/update | Command | RPC [run](../../src/routes/functions/project/project-field/manage-fields.functions.ts) | 已接線 `project.field.update` | RPC | `manage-fields.test.ts` |
| project/project-field/manage-fields/delete | Command | RPC [run](../../src/routes/functions/project/project-field/manage-fields.functions.ts) | 已接線 `project.field.delete` | RPC | `manage-fields.test.ts` |
| project/project-item/manage-issue-items/add | Command | HTTP [POST /api/project/manage-issue-items](../../src/routes/api/project/manage-issue-items/route.ts)、RPC [run](../../src/routes/functions/project/project-item/manage-issue-items.functions.ts) | 已接線 `project.projectItem.addIssue` | Both | [manage-issue-items.test.ts](../../src/contexts/project/tests/application/project-item/manage-issue-items.test.ts) |
| project/project-item/manage-issue-items/remove | Command | HTTP [POST /api/project/manage-issue-items](../../src/routes/api/project/manage-issue-items/route.ts)、RPC [run](../../src/routes/functions/project/project-item/manage-issue-items.functions.ts) | 已接線 `project.projectItem.removeIssue` | Both | `manage-issue-items.test.ts` |
| project/project-view/manage-views/create | Command | RPC [run](../../src/routes/functions/project/project-view/manage-views.functions.ts) | 已接線 `project.view.create` | RPC | [manage-views.test.ts](../../src/contexts/project/tests/integration/project-view/manage-views.test.ts) |
| project/project-view/manage-views/delete | Command | RPC [run](../../src/routes/functions/project/project-view/manage-views.functions.ts) | 已接線 `project.view.delete` | RPC | `manage-views.test.ts` |
| project/project-view/manage-views/update | Command | RPC [run](../../src/routes/functions/project/project-view/manage-views.functions.ts) | 已接線 `project.view.update` | RPC | `manage-views.test.ts` |
| project/project/manage-project/close | Command | HTTP [POST /api/project/manage](../../src/routes/api/project/manage/route.ts)、RPC [submitProjectChange](../../src/routes/functions/project/project/manage-project.functions.ts) | 已接線 `project.project.close` | Both | [project-lifecycle.test.ts](../../src/contexts/project/tests/integration/project/project-lifecycle.test.ts) |
| project/project/manage-project/delete | Command | HTTP [POST /api/project/manage](../../src/routes/api/project/manage/route.ts)、RPC [submitProjectChange](../../src/routes/functions/project/project/manage-project.functions.ts) | 已接線 `project.project.delete` | Both | `project-lifecycle.test.ts` |
| project/project/manage-project/rename | Command | HTTP [POST /api/project/manage](../../src/routes/api/project/manage/route.ts)、RPC [submitProjectChange](../../src/routes/functions/project/project/manage-project.functions.ts) | 已接線 `project.project.rename` | Both | `project-lifecycle.test.ts` |
| project/project/manage-project/reopen | Command | HTTP [POST /api/project/manage](../../src/routes/api/project/manage/route.ts)、RPC [submitProjectChange](../../src/routes/functions/project/project/manage-project.functions.ts) | 已接線 `project.project.reopen` | Both | `project-lifecycle.test.ts` |
| project/read-public-container | Query | HTTP [GET /api/project/read-public-container](../../src/routes/api/project/read-public-container/route.ts)、RPC [run](../../src/routes/functions/project/project/read-public-container.functions.ts) | 具契約 `project.project.readPublicSummary` | Both | [read-public-container.test.ts](../../src/contexts/project/tests/contracts/project/read-public-container.test.ts) |
| project/repository-link/manage-repository-links/link | Command | RPC [run](../../src/routes/functions/project/repository-link/manage-repository-links.functions.ts) | 已接線 `project.repositoryLink.link` | RPC | [manage-repository-links.test.ts](../../src/contexts/project/tests/integration/repository-link/manage-repository-links.test.ts) |
| project/repository-link/manage-repository-links/unlink | Command | RPC [run](../../src/routes/functions/project/repository-link/manage-repository-links.functions.ts) | 已接線 `project.repositoryLink.unlink` | RPC | `manage-repository-links.test.ts` |
| project/task/list | Query | RPC [run](../../src/routes/functions/project/task/task.functions.ts) | 已接線 `project.task.list` | RPC | [待辦契約](../../src/contexts/project/contracts/operations/task/task.contract.ts) |
| project/task/create | Command | RPC [run](../../src/routes/functions/project/task/task.functions.ts) | 已接線 `project.task.create` | RPC | `task.contract.ts` |
| project/task/edit | Command | RPC [run](../../src/routes/functions/project/task/task.functions.ts) | 已接線 `project.task.edit` | RPC | `task.contract.ts` |
| project/task/complete | Command | RPC [run](../../src/routes/functions/project/task/task.functions.ts) | 已接線 `project.task.complete` | RPC | `task.contract.ts` |
| project/task/move-to-project | Command | RPC [run](../../src/routes/functions/project/task/task.functions.ts) | 已接線 `project.task.moveToProject` | RPC | [待辦移交驗收](../../tests/integration/context-activation.test.ts) |
| project/task/reopen | Command | RPC [run](../../src/routes/functions/project/task/task.functions.ts) | 已接線 `project.task.reopen` | RPC | `task.contract.ts` |
| project/task/delete | Command | RPC [run](../../src/routes/functions/project/task/task.functions.ts) | 已接線 `project.task.delete` | RPC | `task.contract.ts` |
| project/set-item-archived | Command | RPC [run](../../src/routes/functions/project/project-item/set-item-archived.functions.ts) | 已接線 `project.projectItem.setArchived` | RPC | [set-item-archived.test.ts](../../src/contexts/project/tests/integration/project-item/set-item-archived.test.ts) |
| project/set-visibility | Command | RPC [run](../../src/routes/functions/project/project/set-visibility.functions.ts) | 已接線 `project.project.setVisibility` | RPC | [set-visibility.test.ts](../../src/contexts/project/tests/integration/project/set-visibility.test.ts) |

</details>

<details>
<summary>content</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| content/file.download | 協定 | HTTP [GET /api/repository/files/download](../../src/routes/api/repository/files/download/route.ts) | 保留協定 | 原協定 | [read-files.test.ts](../../src/contexts/content/tests/integration/file/read-files.test.ts) |
| content/file/extract-work-items | Query | RPC [run](../../src/routes/functions/content/file/extract-work-items.functions.ts) | `content.file.extractWorkItems` | RPC | [repository-versions.spec.ts](../../tests/e2e/repository-versions.spec.ts) |
| content/file/read-files/list | Query | RPC [run](../../src/routes/functions/content/file/read-files.functions.ts) | `content.file.list` | RPC | `read-files.test.ts` |
| content/file/read-files/history | Query | RPC [run](../../src/routes/functions/content/file/read-files.functions.ts) | `content.file.history` | RPC | `read-files.test.ts` |
| content/file/write-file/create | Command | RPC [run](../../src/routes/functions/content/file/write-file.functions.ts) | `content.file.create` | RPC | [write-file.test.ts](../../src/contexts/content/tests/integration/file/write-file.test.ts) |
| content/file/write-file/revise | Command | RPC [run](../../src/routes/functions/content/file/write-file.functions.ts) | `content.file.revise` | RPC | `write-file.test.ts` |
| content/announcement/read | Query | HTTP [POST /api/content/announcements](../../src/routes/api/content/announcements/route.ts) | `content.announcement.read` | — | — |
| content/announcement/feed | Query | HTTP [POST /api/content/announcements](../../src/routes/api/content/announcements/route.ts) | `content.announcement.feed` | — | — |
| content/announcement/inbox | Query | HTTP [POST /api/content/announcements](../../src/routes/api/content/announcements/route.ts) | `content.announcement.inbox` | — | — |
| content/announcement/markRead | Command | HTTP [POST /api/content/announcements](../../src/routes/api/content/announcements/route.ts) | `content.announcement.markRead` | — | — |
| content/announcement/publish | Command | HTTP [POST /api/content/announcements](../../src/routes/api/content/announcements/route.ts) | `content.announcement.publish` | — | — |
| content/announcement/withdraw | Command | HTTP [POST /api/content/announcements](../../src/routes/api/content/announcements/route.ts) | `content.announcement.withdraw` | — | — |
| content/knowledge-entry/read | Query | HTTP [POST /api/knowledge/entries](../../src/routes/api/knowledge/entries/route.ts) | `knowledge.knowledgeEntry.read` | — | — |
| content/knowledge-entry/draft | Command | HTTP [POST /api/knowledge/entries](../../src/routes/api/knowledge/entries/route.ts) | `knowledge.knowledgeEntry.draft` | — | — |
| content/knowledge-entry/verify | Command | HTTP [POST /api/knowledge/entries](../../src/routes/api/knowledge/entries/route.ts) | `knowledge.knowledgeEntry.verify` | — | — |
| content/knowledge-entry/publish | Command | HTTP [POST /api/knowledge/entries](../../src/routes/api/knowledge/entries/route.ts) | `knowledge.knowledgeEntry.publish` | — | — |
| content/knowledge-entry/withdraw | Command | HTTP [POST /api/knowledge/entries](../../src/routes/api/knowledge/entries/route.ts) | `knowledge.knowledgeEntry.withdraw` | — | — |
| content/digest-subscription/read | Query | RPC [run](../../src/routes/functions/content/digest-subscription/digest-subscription.functions.ts) | `conversation.digestSubscription.read` | LINE 共用入口保留既有讀取格式。 | — |
| content/digest-subscription/subscribe | Command | RPC [run](../../src/routes/functions/content/digest-subscription/digest-subscription.functions.ts) | `conversation.digestSubscription.subscribe` | 本人啟用，LINE 共用入口保留既有設定格式。 | — |
| content/digest-subscription/cancel | Command | RPC [run](../../src/routes/functions/content/digest-subscription/digest-subscription.functions.ts) | `conversation.digestSubscription.cancel` | 本人取消，LINE 共用入口保留既有設定格式。 | — |
| content/announcement/list | Query | HTTP [POST /api/content/announcements](../../src/routes/api/content/announcements/route.ts) | `content.announcement.list` | — | — |
| content/announcement/revise | Command | HTTP [POST /api/content/announcements](../../src/routes/api/content/announcements/route.ts) | `content.announcement.revise` | — | — |

</details>

<details>
<summary>finance</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| finance/expense-claim/read | Query | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.read` | — | — |
| finance/expense-claim/personal | Query | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.personal` | — | — |
| finance/expense-claim/createDraft | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.createDraft` | 舊 saveDraft 請求省略版本時轉入建立。 | — |
| finance/expense-claim/updateDraft | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.updateDraft` | 舊 saveDraft 請求帶版本時轉入更新。 | — |
| finance/expense-claim/attachReceipt | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.attachReceipt` | — | — |
| finance/expense-claim/submitPersonal | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.submitPersonal` | — | — |
| finance/expense-claim/approvePersonal | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.approvePersonal` | 舊 reviewPersonal 請求的 approve 決定轉入核准。 | — |
| finance/expense-claim/rejectPersonal | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.rejectPersonal` | 舊 reviewPersonal 請求的 reject 決定轉入駁回。 | — |
| finance/expense-claim/summarize | Query | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.summarize` | — | — |
| finance/expense-claim/submit | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.submit` | — | — |
| finance/expense-claim/approve | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.approve` | — | — |
| finance/expense-claim/reject | Command | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.reject` | — | — |
| finance/expense-claim/list | Query | HTTP [POST /api/finance/claims](../../src/routes/api/finance/claims/route.ts) | `finance.expenseClaim.list` | — | — |
| finance/disbursement/history | Query | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.request.history` | RPC | [驗收](../../tests/integration/finance-disbursement.test.ts) |
| finance/disbursement/recipients | Query | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.reward.recipients` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/reconcile | Query | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.disbursement.reconcile` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/submit | Command | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.request.submit` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/read | Query | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.request.read` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/list | Query | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.request.list` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/approve | Command | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.request.approve` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/reject | Command | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.request.reject` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/withdraw | Command | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.request.withdraw` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/grant | Command | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.reward.grant` | RPC | `finance-disbursement.test.ts` |
| finance/disbursement/reverse | Command | RPC [run](../../src/routes/functions/finance/disbursement/disbursement.functions.ts) | `finance.disbursement.reverse` | RPC | `finance-disbursement.test.ts` |
| finance/budget/readHistorical | Query | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.allocation.readHistorical` | RPC | [驗收](../../tests/integration/finance-budget.test.ts) |
| finance/budget/recover | Command | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.allocation.recover` | RPC | `finance-budget.test.ts` |
| finance/budget/list | Query | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.allocation.list` | RPC | `finance-budget.test.ts` |
| finance/budget/create | Command | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.budget.create` | RPC | `finance-budget.test.ts` |
| finance/budget/read | Query | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.budget.read` | RPC | `finance-budget.test.ts` |
| finance/budget/adjust | Command | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.budget.adjust` | RPC | `finance-budget.test.ts` |
| finance/budget/setCheckoutRate | Command | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.budget.setCheckoutRate` | RPC | `finance-budget.test.ts` |
| finance/budget/allocate | Command | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.allocation.allocate` | RPC | `finance-budget.test.ts` |
| finance/budget/reclaim | Command | RPC [run](../../src/routes/functions/finance/budget/budget.functions.ts) | `finance.allocation.reclaim` | RPC | `finance-budget.test.ts` |

</details>

<details>
<summary>tools</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| tools/native | 協定 | RPC [run](../../src/routes/functions/tools/native.functions.ts) | 保留協定 | 將個人待辦或目標庫的查詢與具名命令交給目的域。 | — |

</details>

<details>
<summary>interaction</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| interaction/groupBinding/compatibility | Command | HTTP [POST /api/line/group-notifications](../../src/routes/api/line/group-notifications/route.ts) | 保留協定 | 既有 HTTP 轉接：非 Project 委派具名契約；Project 保留原行為 | [line-group-notifications.test.ts](../../tests/integration/line-group-notifications.test.ts) |

</details>

<details>
<summary>points</summary>

| 意圖 | 分類 | 正式入口 | 契約或處置 | 目標與相容性 | 驗收來源 |
| --- | --- | --- | --- | --- | --- |
| points/points/list | Query | RPC [run](../../src/routes/functions/points/points/points.functions.ts) | `points.account.list` | RPC | [驗收](../../tests/integration/points-ledger.test.ts) |
| points/points/read | Query | RPC [run](../../src/routes/functions/points/points/points.functions.ts) | `points.account.read` | RPC | `points-ledger.test.ts` |
| points/points/create | Command | RPC [run](../../src/routes/functions/points/points/points.functions.ts) | `points.program.create` | RPC | `points-ledger.test.ts` |
| points/points/authorize | Command | RPC [run](../../src/routes/functions/points/points/points.functions.ts) | `points.authorization.set` | RPC | `points-ledger.test.ts` |
| points/points/grant | Command | RPC [run](../../src/routes/functions/points/points/points.functions.ts) | `points.transaction.grant` | RPC | `points-ledger.test.ts` |
| points/points/deduct | Command | RPC [run](../../src/routes/functions/points/points/points.functions.ts) | `points.transaction.deduct` | RPC | `points-ledger.test.ts` |
| points/points/reverse | Command | RPC [run](../../src/routes/functions/points/points/points.functions.ts) | `points.transaction.reverse` | RPC | `points-ledger.test.ts` |

</details>

<!-- /operation-inventory -->

### Internal 與協定背後的呼叫鏈

從呼叫端追到具名 Composition，分清誰提供事實、誰判斷資格、誰提交變更。要查現有伺服器契約，在 `src/bootstrap/operations/` 搜尋 `@publicServerContract`，再對匯出符號查找引用。核對交易時，沿呼叫鏈確認讀寫是否共用同一個 Scope。

例如，[等待 Repository 目錄變更](../../src/bootstrap/operations/repository/insights/await-change.server.ts)會向 [Account](../../src/bootstrap/operations/account/collaboration.server.ts) 取得非本人 Owner 的歸屬事實，再由 IAM 判斷存取資格。確認可監聽的文件後，伺服器才等待變更。傳回新版本前會重新核對授權與文件路徑。

Repository Event Bus 依[自動化目錄](../../src/contexts/repository/domain/actions/automations.ts)接線。協作通知涵蓋 Issue、Discussion 與 Pull Request。專用訂閱處理指派、提及、簽退審核、個人成就、結案收據、快照觸發與 LINE 群組通知。各消費者獨立判定資格與提交效果。[訂閱接線](../../src/bootstrap/events/repository-event-bus.server.ts) · [儲存庫排程](../../src/bootstrap/operations/repository/actions/scheduled-actions.server.ts) · [共用排程入口](../../src/bootstrap/operations/repository-events/retry-repository-events.server.ts)

### Internal 的事件、作業及維運入口

同一背景工作可由排程或常駐 worker 觸發。下表按持久化效果區分工作，查權、存在性判斷與交易內清理沿原用例追查。

| 責任              | Actor 或觸發點             | 意圖                                   | 實作                                                                                                                    | 測試來源                                                                                     |
| ----------------- | -------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Repository        | Repository Events          | 重送待處理事件；失敗的訂閱可獨立重送   | [retry-repository-events.server.ts](../../src/bootstrap/operations/repository-events/retry-repository-events.server.ts) | [issue-achievement.test.ts](../../tests/integration/issue-achievement.test.ts)               |
| Account           | Identity deletion          | 重試已提交的 Firebase Auth 身分刪除    | [identity-deletion.server.ts](../../src/bootstrap/operations/account/identity-deletion.server.ts)                       | [ownership.test.ts](../../tests/integration/ownership.test.ts)                               |
| Repository 收件匣      | Issue assigned             | 在來源交易範圍內處理受指派者的收件資料 | [receive-issue-assignment.server.ts](../../src/bootstrap/operations/repository/receive-issue-assignment.server.ts)    | [notification-inbox.test.ts](../../tests/integration/notification-inbox.test.ts)             |
| Account           | Issue closed               | 套用符合條件的成就，重送不得重複授予   | [collaboration.server.ts](../../src/bootstrap/operations/account/collaboration.server.ts)                               | [issue-achievement.test.ts](../../tests/integration/issue-achievement.test.ts)               |
| Repository        | Issue closed               | 記錄 workflow run                      | [collaboration.server.ts](../../src/bootstrap/operations/repository/collaboration.server.ts)                            | [issue-achievement.test.ts](../../tests/integration/issue-achievement.test.ts)               |
| Repository／App | Issue closed               | 依群組綁定排入 LINE 通知               | [line-group-delivery.server.ts](../../src/bootstrap/operations/repository/line-group-delivery.server.ts)  | [line-group-notifications.test.ts](../../tests/integration/line-group-notifications.test.ts) |
| App               | LINE command worker        | 領取已持久化的事件並執行命令           | [line-worker.server.ts](../../src/bootstrap/operations/line-messaging/line-worker.server.ts)                            | [webhook.test.ts](../../tests/integration/webhook.test.ts)                                   |
| App               | LINE reply worker          | 在有效租約及 reply token 下傳送回覆    | [line-worker.server.ts](../../src/bootstrap/operations/line-messaging/line-worker.server.ts)                            | [webhook.test.ts](../../tests/integration/webhook.test.ts)                                   |
| App               | LINE outbox worker 或 cron | 重新核對綁定及來源狀態，處理待送通知   | [line-delivery.server.ts](../../src/bootstrap/operations/line-messaging/line-delivery.server.ts)                        | [line-group-notifications.test.ts](../../tests/integration/line-group-notifications.test.ts) |
| App               | LINE worker 維運 CLI       | 按 channel 與 eventId 重排失敗工作     | [line-worker-entry.server.ts](../../src/bootstrap/operations/line-messaging/line-worker-entry.server.ts)                | [webhook.test.ts](../../tests/integration/webhook.test.ts)                                   |

### Firebase 用戶端協定

瀏覽器依[Firestore 規則](../../src/infrastructure/integrations/firebase/deployment/firestore/firestore.rules)讀取集合或監聽單一文件。集合快照提供畫面資料，變更訊號只提示重讀。收到訊號後，原查詢仍須依目前身分與資源權限取得內容。

| 來源                                                                                     | 實際操作                                                                                                                                   |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [帳戶存取](../../src/app/features/account/directory/account-access-signal.ts)            | 監聽 `workspaceAccessChanges`，依身分與選定範圍重查受影響的資源。                                                                          |
| [個人成就](../../src/app/features/account/achievement/achievements.tsx)                  | 訂閱本人 `achievements` 集合。                                                                                                             |
| [Repository 清單](../../src/app/features/repository/repository/repository-directory.tsx) | 個人清單依 `ownerId` 訂閱本人擁有的 Repository。組織清單以變更訊號觸發伺服器重讀。                                                         |
| [Issue 模板來源](../../src/app/features/repository/issue-template/template-source.tsx)   | 訂閱本人 `issueTemplates` 集合，由[模板表單](../../src/app/features/repository/issue/issue-templates.tsx)寫入。                            |
| [Repository 與全域清單](../../src/app/features/repository/live/listen.ts)                | 監聽目錄或個別資源的變更文件。流量與簽到直接使用 `repository.insights.awaitChange`，其他來源在瀏覽器監聽失敗時改由同一操作驗權並等待變更。 |

各來源的通知範圍與授權依 [Repository 章程](../../src/contexts/repository/CONTEXT.md#協作頁面即時重讀)。[全域清單](../../src/app/widgets/resource-list/live-resources.ts)依伺服器回傳的掃描範圍建立訂閱，包含查無符合項目的來源。

### 生命週期的交付條件

| 階段     | 判定與交付                                                                                                                        |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Create   | 查無相同意圖及 ID，才預覽新檔；驗證與實際寫入使用同一份計畫。路徑、符號或傳輸衝突應在寫入前失敗。尚未接上用例的操作只可拒絕請求。 |
| Extend   | 同一意圖已有契約，新增呼叫者所需傳輸。核對已發布 ID、Schema、授權、Composition 及既有 Route；無法唯一辨識時指出檔案並中止。       |
| Migrate  | 從現有入口與測試固定 wire format、狀態碼、可見性、交易和副作用，再抽取契約。既有用例的資源授權仍由原所有者執行。                  |
| Validate | 正向核對每份契約的傳輸與接線，反向核對每個正式入口的契約或具體協定理由，並以反例檢驗拒絕能力。                                    |
| Verify   | 在同一 SHA 經正式入口測試成功及拒絕、並驗收適用的事件、持久化與重試。記錄工具版本、測試退出碼及未驗證部分。                       |

### Repository 授權操作

既有 manage-access 承接 inspect-direct、inspect-people、set-role 及相容的 grant-direct、revoke-direct。set-role 帶入 ownerId、repositoryId、uid、role 與 version，role 為 null 時撤回直接來源。Team grant 接受 role 與庫授權版本 accessVersion，組織政策沿用 expectedVersion。授權生效時通知受影響的帳戶。具名邀請 send 保存 role，accept 在同一交易核對發起人的現有能力與目標世代。

組織存取設定使用不帶 repositoryId 的 inspect，要求組織有效 Owner。庫內團隊設定帶入 repositoryId，由該庫的 Admin 取得同一操作的單庫投影及版本。變更團隊角色的交易會再次檢查該庫有效權限。組織基礎權限由帳戶層操作控制。

`/api/iam/change-owner-eligibility` 的 `revoke-owner` 保留為相容協定，使用來源 Account `account.owner.remove` 的同一直接 Owner 用例與交易，不另建立重複 Operation ID；IAM 成員新增、移除各自具有具名契約。
