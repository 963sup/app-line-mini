# Project 操作、契約與驗收

## 邊界決策與拒絕語意

| 操作語意 | 所需依據               | 成立結果           | 拒絕或重送                       |
| -------- | ---------------------- | ------------------ | -------------------------------- |
| 收錄工作 | 管理者、專案、來源識別 | 獨立 Item          | 無來源資格時拒絕                 |
| 轉正草稿 | 草稿、目的庫與意圖     | Issue 與引用同提交 | 相同意圖重送不重建，衝突不得覆寫 |
| 查詢視圖 | 讀者與篩選條件         | 授權後的頁面及統計 | 撤權後不得由計數洩露來源         |

表內為契約語意索引。下列具名操作保留發布識別、方向和相容格式。外部依賴由[章程](CONTEXT.md)指定來源。驗收以來源重讀、授權失效與重送後效果為準。

## 操作追溯與驗收

正式 HTTP 與 RPC 共用輸入輸出依操作清冊。 [編輯用例](../application/project-access.service.ts)核對主體及 IAM 名冊。[寫入端](../../../infrastructure/persistence/project/firestore/project-main.server.ts)在同一嘗試重驗 Owner 版本並套用領域決策。

[期限查詢](../application/project-read-project-date-deadline.query.ts)先讀同一批 Project、Item、Field，取得 IAM 資格和必要的 Repository Issue 讀權後才讀 Status。[待辦移交](../application/project-manage-project-task.command.ts)與來源收據共用同一次交易。重送時若草稿已轉正，須重驗 Issue 可見性。[撤權與延遲讀取驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/application/project-item/manage-issue-items.test.ts)

[草稿轉正](../application/project-convert-draft-issue.command.ts)依[共同交易](../../../../docs/development/architecture.md#共同交易)重讀專案。領域判定轉正、拒絕或重送。Application 在同一嘗試內安排來源建立及繫結，重送先確認目的庫讀權和 Owner，再核對原 Issue 所屬庫。[Bootstrap](../../../bootstrap/dependencies/project/firestore/project-main.server.ts) 將轉正與投影用例綁定至具名 Port。Adapter 固定文件鍵並執行條件寫入。

[項目查詢](../application/project-list-my-projects.query.ts)逐頁向 Repository 取得當前授權投影，保留 Item 身分與本專案欄位。關係圖只選取全頁合併後可讀且未封存的 Issue，超過來源上限則整體略過。Adapter 依同一快照分頁，不逐項查詢。

[操作清冊](../../../../docs/development/operations.md)

| 能力與用例     | 操作者、資源、授權及狀態效果                                                                                                                                 | 模型／用例、入口或 Port                                                                                                                                               | Adapter／組裝與驗收                                                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 容器生命週期   | 可管理 Owner 的使用者依建立意圖取得專案；後續改名、關閉、重開、刪除作用於穩定 ID 及版本。                                                                    | [manage-project](../application/project-manage-project.command.ts) · [契約](../contracts/project-manage-project.contract.ts)                                    | [接線](../../../bootstrap/dependencies/project/firestore/project-main.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project/project-lifecycle.test.ts)                            |
| 目錄與公開標題 | 以當前 Owner 與可見性查閱標題，撤回分享後相同 URL 停止揭露。                                                                                                 | [read-public-container](../application/project-read-public-container.query.ts) · [契約](../contracts/project-read-public-container.contract.ts)                | [接線](../../../bootstrap/operations/project/project/project-read-public-container.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project/set-visibility.test.ts)                     |
| 收錄與封存     | 有專案管理資格者收錄可讀來源或解除；項目封存保留來源，查詢與計數依兩端權限。                                                                                 | [manage-issue-items](../application/project-manage-issue-items.command.ts) · [契約](../contracts/project-item-manage-issue-items.contract.ts)              | [接線](../../../bootstrap/dependencies/project/firestore/project-main.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-item/set-item-archived.test.ts)                       |
| 草稿與轉正     | 操作者具 Project 管理資格與目的 Repository 的 Issue 建立資格。轉正時同筆建立 Issue 並繫結原 Item；並行與解除後重送不能再建 Issue，來源撤權後不能使用原結果。 | [convert-draft-issue](../application/project-convert-draft-issue.command.ts) · [契約](../application/project-convert-draft-issue.out-port.ts)                   | [接線](../../../bootstrap/operations/project/project-item/project-convert-draft-issue.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-item/convert-draft-issue.test.ts)        |
| 視圖設定       | 管理者為專案建立或異動已儲存視圖，編輯、刪除須比對版本，只影響專案呈現。                                                                                     | [manage-views](../application/project-manage-views.command.ts) · [契約](../contracts/project-view-manage-views.contract.ts)                                | [接線](../../../bootstrap/dependencies/project/firestore/project-main.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-view/manage-views.test.ts)                            |
| 同 Owner 導覽  | 管理者在同 Owner 的專案與庫間新增或移除 Link；重讀後確認關係，來源 Issue 仍獨立。                                                                            | [manage-repository-links](../application/project-manage-repository-links.command.ts) · [契約](../application/project-manage-repository-links.out-port.ts) | [接線](../../../infrastructure/persistence/project/firestore/project-repository-links.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/repository-link/manage-repository-links.test.ts) |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../../docs/development/operations.md)

**分工驗收。** 同一草稿並行轉正後以原 Item 身分重讀，只能對應一個來源 Issue；解除收錄後重播原轉換不能重建 Item。讀者失去來源讀權時，以儲存 View 和一般清單分別重查項目與數量。

**模組接線。** [專案清單 Port](../application/project-list-my-projects.out-port.ts)定義「已解析項目」，經既有 client 與 persistence 契約提供。轉正命令使用 Item 身分、來源命令及版本化交易，與清單投影的欄位獨立。

草稿轉正透過 [Repository 來源建立契約](../../../bootstrap/operations/repository/repository-collaboration.server.ts)提交目的 Issue，Project 在同一交易維護原 Item 的穩定身分。目的庫的 Issue 建立資格維持來源政策。

群組設定的來源查詢在呼叫者交易中讀取專案 Owner 與建立世代。 [群組綁定設計](../../../../docs/design/line/group/interaction.md)

**欄位與欄位值。** [manage-fields](../application/project-manage-fields.command.ts) · [契約](../contracts/project-field-manage-fields.contract.ts) · [Port](../application/project-manage-fields.out-port.ts) · [Emulator 案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-field/manage-fields.test.ts)。欄位建立、取值、更新及退役已有隔離 Emulator 與瀏覽器驗收案例。

欄位更新／刪除以 Project 管理資格與定義版本提交，保持 Option ID，拒絕跨 Project、退役寫入、過期版本或選項引用失效。欄位退役後重讀 active／archived Item 不披露該值，舊建立請求不能復活欄位。驗收案例見同一欄位 Emulator 測試及 [正式專案操作 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/project-collaboration.spec.ts)。

單選預設值與明示移除選項／週期沿用 project.field.create、project.field.update，驗收新項目套用、既有項目不回填、退役引用清空、同意圖重送及 ID 禁止重用。

[個人待辦移交](../contracts/project-task-task.contract.ts) 以既有 Task RPC 操作、同一 UnitOfWork 及兩端目前事實提交；[交易與重送驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts) · [待辦移交至 Project 的瀏覽器驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/project-collaboration.spec.ts)。

`matrix` 沿用視圖建立、更新、刪除及讀取操作。來源投影可含 `workPosition`，只供讀取。未對齊項目保留 Item 編號和欄位。參見[矩陣契約](CONTEXT.md#工項矩陣)。

## 追查 Issue 關係

[單一專案詳細查詢](../contracts/project-list-my-projects.contract.ts)可明選 `graph: true`，必須指定 `projectNumber`，與摘要互斥。Issue 欄位沿用 [Repository 公開讀取契約](../contracts/repository-public.api.ts)。

- 同次授權讀取的未封存議題 → 超過任一來源上限？；超過任一來源上限？ （是）→ 省略全圖，消費端提示超限；超過任一來源上限？ （否）→ 僅在當前視圖的已授權圖內探索。
- 僅在當前視圖的已授權圖內探索 （上游或下游）→ 兩端都明確開啟且無結案原因？；兩端都明確開啟且無結案原因？ （否）→ 略過這條阻擋關係；兩端都明確開啟且無結案原因？ （是）→ 沿阻擋關係追查。
- 僅在當前視圖的已授權圖內探索 （父項或子項）→ 沿父子關係導覽，結案後仍可追查。

| 範圍                                                                              | 上限與結果                                                                                  |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [來源投影](../../../infrastructure/persistence/repository/firestore/repository-issue.server.ts) | 600 個節點、1,200 筆來源關係、120 筆證據。                                                  |
| [路徑查詢](../../../app/features/project/views/project-trace-work.model.ts)                        | 每個起點對各終點保留一條最短路徑，最多四層、總共 128 條。只有漏掉尚未到達的終點才標記截斷。 |
| [畫面分頁](../../../app/features/project/views/project-work-explorer.view.tsx)                    | 每頁八條。                                                                                  |

**Current · project** — Keep published IDs stable. Translate external facts at the consuming port and retain transaction scope. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
