# 上下文關係圖

Repository、Project、Issue、文件及合約履約的目標邊界與關聯基數見[資源模型設計](resource-model.md)。

Account 向 IAM 查詢本人帳號讀取權，再透過輸出 adapter 讀取帳號摘要。IAM 公開 [CanReadAccount](../../src/contexts/iam/contracts/index.ts)，應用程式[組裝點](../../src/contexts/iam/composition/account-access.server.ts)將政策接到 Account。LINE 與 Firebase 位於平台整合層，身分與授權驗收見[切換驗收](firebase-migration.md)。

### Account × IAM

有效 Owner 的共同不變量見[跨 Context 規則](../../src/contexts/AGENTS.md#account--iam)。Account 管理移轉，IAM 管理資格異動。

- **MUST** 建立 Enterprise 或 Organization 時，將操作者加入成員及直接 Owner 指派。以同一帳戶版本提交。移除成員時撤銷直接 Owner，再次加入時重新指派。遇到版本衝突時重新讀取並確認。[組裝點](../../src/contexts/account/composition/ownership.server.ts) · [並行驗收](../../tests/integration/ownership.test.ts)

### 帳戶清單與登入

切換器引用 Account 的公開資料型別。伺服器從平台 Session 取得操作者，Account 讀取該使用者的成員關係，由 IAM 判斷是否可進入帳戶。側欄顯示平台 Session 的使用者；本機 LINE 登入、token 驗證與平台模擬器共用測試身分清單。[清單契約](../features/account.list-my-accounts.md)

## 工作樹的結構與證據

用 `pnpm context:inspect` 查呼叫路徑，用 `pnpm context:definition` 核對跨檔符號。[共用索引](shared-context.md)

| 實際路徑                                                                                                 | 目前的事實與職責                                                                                         | 目標結構及差異                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes`、`src/layouts`、`src/shadcn/components`                                                            | TanStack Router 保存導覽與 Repository 選取；Layout 組裝共用外框，工作區透過 Account、Project、Repository 的公開 UI 入口組合側欄與資源畫面。              | 工作區負責跨域導覽；各來源 Context 負責資料更新。 [工作區組裝](../../src/routes/_workspace/-workspace-shell.tsx) · [Repository 設定](../../src/contexts/repository/ui/repository-settings.tsx)                                                                           |
| `src/contexts/account`、`src/contexts/iam`、`src/composition`                                            | Account 提供歸屬與成員事實，IAM 裁定有效 Owner 與存取，組裝層注入持久層及驗證身分。                      | Repository 與 Project 的管理須維持各自的資源授權。Team 切換目前仍以 Owner 範圍列資源。 [授權契約](../features/repository.manage-access.md) · [GitHub Project 權限](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects)                             |
| `src/contexts/repository`、`src/contexts/project`、`src/integrations`                                        | Repository 擁有 Issue，Project 儲存收錄引用，讀取時重驗來源。Firebase SDK 與 LINE 接線由各自的 Integration 維護，各 Context 定義其 Firestore 文件與查詢。 | Project 的導覽連結、收錄及來源授權是獨立關係。現行 Issue 已持久化，拆解及阻擋關係透過來源 [Issue 用例](../features/repository.manage-issue-relations.md)維護。 [Project 收錄契約](../features/project.manage-issue-items.md) · [GitHub Project 收錄](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/adding-items-to-your-project) |
| `src/contexts/contract`、`src/contexts/explore`、`src/contexts/notification`、Repository 的 Document 目錄 | Contract 持有履約基準及標的追溯；Document 維護不可變來源版本。Explore 從授權來源查詢容器。Notification 使用 Repository 的授權指派事件投影，持久化本人已讀、完成與儲存狀態。                                                                                 | 跨域寫入與來源撤權的交付狀態見[全庫驗收矩陣](foundation-acceptance.md)。 [資源模型設計](resource-model.md)                                                                                                                                                                                                                         |

個人 Repository 清單已從 Firestore 訂閱取得資料，組織清單仍使用 Query。工作區目前會在來源異動時使部分 Query 失效；這是既有查詢的處理方式。[清單實作](../../src/contexts/repository/ui/repository-directory.tsx) · [來源授權測試](../../tests/browser/repository-access.spec.ts)

## 執行入口查證

| 入口 | 實際責任鏈 | 已有驗收與界線 |
| --- | --- | --- |
| Project 側欄查詢 | Project Query Options → 契約生成的 Server Function → Session → Project 清單用例 → Project 儲存 Adapter。HTTP Server Route 使用同一解析及用例。 | 個人查詢取 Session 的操作者。組織查詢查成員資格，收錄的 Issue 仍按來源讀取權過濾。 [清單契約](../features/project.list-my-projects.md) |
| LINE Webhook | Server Route → [組裝入口](../../src/composition/line-webhook.server.ts) → [驗簽與接收](../../src/integrations/line/messaging/webhook/receive.server.ts) → Inbox → [worker](../../scripts/line/worker.ts)。[事件註冊](../../src/composition/line-events.server.ts) 收集 Context 入口及 Account 註冊。 | [Webhook 測試](../../tests/integration/webhook.test.ts) 驗證驗簽先於解析、重送與租約。 [Worker 測試](../../tests/integration/worker.test.ts) 驗證獨立處理回覆與背景命令。正式 LINE 事件投遞須另驗。 |

Repository 相關資源的交付狀態與新增能力驗收見[Repository 資源基準](repository-resource-baseline.md)。

Project 的來源協作、規劃投影、目前 IAM 權限與目標角色差異依 [Project Context 基準](../../src/contexts/project/CONTEXT.md)。

IAM 分別提供本人帳號與公開摘要政策。Account 保存追蹤關係並投影雙方清單。[公開契約](../features/account.read-public-profile.md)

## 實作映射

實際擁有者、Feature Contract、匯入與消費者見[共用上下文](shared-context.md)。在 `context:query` 輸入完整 Context ID、操作 ID 或跨域依賴，例如 `contexts/project → contexts/repository`，再依來源位置查證。操作登記表示契約狀態，部署狀態以環境驗收為準。

Repository 提供具名的[來源授權契約](../../src/contexts/repository/composition/access.server.ts)。移轉 Repository 時，由 Repository 擁有交易，Project 提供解除失效導覽關係的持久化埠。Project Item 仍以來源 Issue 的穩定 ID 定位，讀取時重驗來源權限。[交易驗收](../../src/contexts/repository/tests/application/transfer-repository.test.ts)
