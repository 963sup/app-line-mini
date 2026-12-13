# Project 操作、契約與驗收

正式 HTTP 與 RPC 的共用輸入及輸出依[操作清冊](../../../docs/development/operations.md)。草稿轉正在現行接線內重讀專案與庫，經 Repository 服務建立來源 Issue；工作回應遺失時以同一 Item 對帳。專案角色、工作流程或欄位事件依章程啟動條件處理。[草稿轉正交易](../../bootstrap/dependencies/project/firestore/project.server.ts)

| 能力與用例     | 操作者、資源、授權及狀態效果                                                               | 模型／用例、入口或 Port                                                                                                                                               | Adapter／組裝與驗收                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 容器生命週期   | 可管理 Owner 的使用者依建立意圖取得專案；後續改名、關閉、重開、刪除作用於穩定 ID 及版本。  | [manage-project](application/commands/project/manage-project.ts) · [契約](contracts/operations/project/manage-project.contract.ts)                                    | [接線](../../bootstrap/dependencies/project/firestore/project.server.ts) · [驗收](tests/integration/project/project-lifecycle.test.ts)                            |
| 目錄與公開標題 | 以當前 Owner 與可見性查閱標題，撤回分享後相同 URL 停止揭露。                               | [read-public-container](application/queries/project/read-public-container.ts) · [契約](contracts/operations/project/read-public-container.contract.ts)                | [接線](../../bootstrap/operations/project/project/read-public-container.server.ts) · [驗收](tests/integration/project/set-visibility.test.ts)                     |
| 收錄與封存     | 有專案管理資格者收錄可讀來源或解除；項目封存保留來源，查詢與計數依兩端權限。               | [manage-issue-items](application/commands/project-item/manage-issue-items.ts) · [契約](contracts/operations/project-item/manage-issue-items.contract.ts)              | [接線](../../bootstrap/dependencies/project/firestore/project.server.ts) · [驗收](tests/integration/project-item/set-item-archived.test.ts)                       |
| 草稿與轉正     | 操作者具 Project 管理資格與目的 Repository 的 Issue 建立資格。轉正時同筆建立 Issue 並繫結原 Item；並行與解除後重送不能再建 Issue，來源撤權後不能使用原結果。 | [convert-draft-issue](application/commands/project-item/convert-draft-issue.ts) · [契約](application/ports/out/project-item/convert-draft-issue.ts)                   | [接線](../../bootstrap/operations/project/project-item/convert-draft-issue.server.ts) · [驗收](tests/integration/project-item/convert-draft-issue.test.ts)        |
| 視圖設定       | 管理者為專案建立或異動已儲存視圖，編輯、刪除須比對版本，只影響專案呈現。                   | [manage-views](application/commands/project-view/manage-views.ts) · [契約](contracts/operations/project-view/manage-views.contract.ts)                                | [接線](../../bootstrap/dependencies/project/firestore/project.server.ts) · [驗收](tests/integration/project-view/manage-views.test.ts)                            |
| 同 Owner 導覽  | 管理者在同 Owner 的專案與庫間新增或移除 Link；重讀後確認關係，來源 Issue 仍獨立。          | [manage-repository-links](application/commands/repository-link/manage-repository-links.ts) · [契約](application/ports/out/repository-link/manage-repository-links.ts) | [接線](../../infrastructure/persistence/project/firestore/repository-links.server.ts) · [驗收](tests/integration/repository-link/manage-repository-links.test.ts) |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**分工驗收。** 同一草稿並行轉正後以原 Item 身分重讀，只能對應一個來源 Issue；解除收錄後重播原轉換不能重建 Item。讀者失去來源讀權時，以儲存 View 和一般清單分別重查項目與數量。[轉正](tests/integration/project-item/convert-draft-issue.test.ts) · [View](tests/integration/project-view/manage-views.test.ts)

**模組接線。** [專案清單 Port](application/ports/out/project/list-my-projects.ts)定義「已解析項目」，經既有 client 與 persistence 契約提供。轉正命令使用 Item 身分、來源命令及版本化交易，與清單投影的欄位獨立。

草稿轉正透過 [Repository 來源建立契約](../../bootstrap/operations/repository/collaboration.server.ts)提交目的 Issue，Project 在同一交易維護原 Item 的穩定身分。目的庫的 Issue 建立資格維持來源政策。

群組設定的來源查詢在呼叫者交易中讀取專案 Owner 與建立世代。 [群組綁定設計](../../../docs/design/line-group-interaction.md)

**欄位與欄位值。** [manage-fields](application/commands/project-field/manage-fields.ts) · [契約](contracts/operations/project-field/manage-fields.contract.ts) · [Port](application/ports/out/project-field/manage-fields.ts) · [Emulator 案例](tests/integration/project-field/manage-fields.test.ts)。欄位建立、取值、更新及退役已有隔離 Emulator 與瀏覽器驗收案例。

欄位更新／刪除以 Project 管理資格與定義版本提交，保持 Option ID，拒絕跨 Project、退役寫入、過期版本或選項引用失效。欄位退役後重讀 active／archived Item 不披露該值，舊建立請求不能復活欄位。驗收案例見同一欄位 Emulator 測試及 [正式專案操作](../../../tests/e2e/project-collaboration.spec.ts)。

單選預設值與明示移除選項／週期沿用 project.field.create、project.field.update，驗收新項目套用、既有項目不回填、退役引用清空、同意圖重送及 ID 禁止重用：[欄位整合案例](tests/integration/project-field/manage-fields.test.ts)。

[個人待辦移交](contracts/operations/task/task.contract.ts) 以既有 Task RPC 操作、同一 UnitOfWork 及兩端目前事實提交；[交易與重送驗收](../../../tests/integration/context-activation.test.ts) · [Tools → Project 瀏覽器驗收](../../../tests/e2e/project-collaboration.spec.ts)。
