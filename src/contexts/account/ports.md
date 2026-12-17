# Account 操作、契約與驗收

分開驗證本人與他人查詢 → Profile 組織狀態另須雙方仍同屬組織；分開驗證本人與他人查詢 → 私人摘要、贊助連結及個人片段各依可見性判定；刪除組織 （存在依賴）→ 不得提交；外部 Auth 清理 → 按 UID 工作重試，重送建帳不能恢復已刪綁定。

[個人檔案入口](../../routes/api/handlers/account/profile/user-profile.http.server.ts) · [刪除及回滾](../../../tests/integration/resource-lifecycle.test.ts)

| 能力與用例           | 操作者、資源、授權及狀態效果                                                                    | 模型／用例、入口或 Port                                                                                                                                                | Adapter／組裝與驗收                                                                                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 帳戶治理與名冊       | 有效 Owner 管理所屬帳戶。以版本更新指派／結構，拒絕移除最後有效 Owner、跨組織或有環父子關係。   | [manage-owners](application/commands/ownership/manage-owners.ts) · [契約](contracts/operations/ownership/manage-owners.input.ts)                                       | [接線](../../infrastructure/persistence/account/firestore/ownership.server.ts) · [驗收](../../../tests/integration/ownership.test.ts)                                                                                        |
| 身分交換、註冊與移除 | 登入者須出示對應 Channel 的有效憑證；註冊時主綁定必須一致。刪除後清理工作可重啟，舊憑證須失效。 | [exchange-line-credential](application/commands/identity/exchange-line-credential.ts) · [契約](../../bootstrap/operations/line-identity/line-firebase-token.server.ts) | [接線](../../infrastructure/persistence/account/firestore/line-identity.server.ts) · [驗收](../../../tests/firebase/line-identity.spec.ts)                                                                                   |
| 個人 Gist 庫         | 已登入者依 owner 查可見項目；本人在版本與容量限制內建立、編輯、刪除。私人內容只對本人可見。     | [manage-gists](application/commands/gist/manage-gists.ts) · [契約](contracts/operations/gists/gists.contract.ts)                                                       | [接線](../../infrastructure/persistence/account/firestore/gists.server.ts) · [驗收](../../../tests/integration/account-gists-sponsors.test.ts)                                                                               |
| Profile 與追蹤       | 本人更改公開資料或設定對另一名可見使用者的追蹤，重讀以當前觀看者決定可見關係。                  | [set-follow](application/commands/follow/set-follow.ts) · [契約](contracts/operations/follow/set-follow.contract.ts)                                                   | [接線](../../infrastructure/persistence/account/firestore/follow.server.ts) · [驗收](tests/integration/follow/set-follow.test.ts)                                                                                            |
| 組織與團隊           | 管理者對同一帳戶的 Team 改名或換父團隊。以帳戶版次檢查結構；查詢只列可進入範圍。                | [manage-teams](application/commands/team/manage-teams.ts) · [契約](contracts/operations/team/manage-teams.input.ts)                                                    | [接線](../../bootstrap/operations/account/teams.server.ts) · [驗收](tests/application/team/manage-teams.test.ts)                                                                                                             |
| 帳戶目錄             | 本人從 Session 進入帳戶切換器，依 memberships 與資格列出帳戶。                                  | [list-my-accounts](application/queries/directory/list-my-accounts.ts) · [契約](contracts/operations/directory/list-my-accounts.contract.ts)                            | [接線](../../bootstrap/dependencies/account/firestore/list-my-accounts.server.ts) · [驗收](tests/application/directory/list-my-accounts.test.ts)                                                                             |
| Sponsors             | 本人或有效組織 Owner 刊登、下架外部連結。收藏依目前刊登狀態解析。                               | [sponsors](../../bootstrap/operations/account/sponsors/sponsors.server.ts) · [契約](contracts/operations/sponsors/sponsors.contract.ts)                                | [接線](../../infrastructure/persistence/account/firestore/sponsors.server.ts) · [驗收](../../../tests/integration/account-gists-sponsors.test.ts)                                                                            |
| 個人成就             | 可信事件訂閱者按 Issue 關閉原因與操作者判定首次成就。重送保留首次結果。                         | [evaluate-issue-achievement](application/commands/achievement/evaluate-issue-achievement.ts) · [契約](../repository/contracts/index.ts)                                | [訂閱接線](../../bootstrap/operations/account/collaboration.server.ts) · [徽章寫入](../../infrastructure/persistence/account/firestore/achievement.server.ts) · [驗收](../../../tests/integration/issue-achievement.test.ts) |

[目錄用例](application/queries/directory/list-my-accounts.ts)透過[目錄 Port](application/ports/out/directory/list-my-accounts.ts)取得本人與成員事實，採用 IAM 判定，只在企業可見時顯示組織所屬企業。團隊目錄依[目前可進入的團隊](application/queries/team/visible-teams.ts)隱去不可見父團隊。登入與群組指令共同使用[有效帳戶解析](application/services/identity/registered-line-identity.ts)，只有已綁定、Profile 存在且啟用才可取得登入憑證。[團隊切換驗收](../../../tests/browser/team-switcher.spec.ts)

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

### Username 設定

[伺服器入口](../../bootstrap/operations/account/username/username.server.ts) 只接受受信任的 Principal。Account 透過 [UsernameStore](application/ports/out/username/username-store.ts) 在同一 Firestore 交易嘗試讀寫，IAM 提供有效 Owner 判定。

- `account.username.change` 的[命令](application/commands/username/change-username.ts)要求 subject、目標、username、expectedVersion 和 requestId。請求鍵為 1–128 個 ASCII 英數、底線或連字號。首次占名使用版本 0，禁止推測或覆寫現名。
- `account.username.read` 的[查詢](application/queries/username/read-username.ts)依穩定目標或單一名稱讀取，回傳 unassigned、current 或 redirect。無資格、目標消失或綁定不完整均回傳 not-found，不公開帳戶對應。
- [Emulator 驗收](../../../tests/integration/account-username.test.ts)涵蓋跨種類搶名、同帳戶併發、改回舊名、重送、撤權、刪除、提交前中止與 Client 直接存取限制。登入後的[設定 RPC](../../routes/functions/account/username/)只接受穩定目標和預期登入者，名稱反查保留在內部。展開時讀取，送出後重讀現況，未確認時以原請求鍵重試。

**贊助頁交易驗收。** `sponsorsForActor` 呼叫 [Account 用例](application/commands/sponsors/manage-sponsors.ts)，由 [Port](application/ports/out/sponsors/sponsor-pages.ts) 的 Adapter 在同一交易提供最新名冊、刊登與收藏狀態。既有整合案例覆蓋組織所有權和下架；另驗證已有 99 筆收藏時並行收藏兩個不同目標，最多一筆新增。[入口](../../bootstrap/operations/account/sponsors/sponsors.server.ts) · [現有驗收](../../../tests/integration/account-gists-sponsors.test.ts)

**模組接線。** 治理讀取 Port 提供具名 Enterprise／Organization 模型，個人讀取提供 User；公開目錄及 IAM 只消費所需事實。既有 Firestore 識別和文件形狀不變。[治理模型](domain/ownership/governed-account.ts) · [來源 Adapter](../../infrastructure/persistence/account/firestore/ownership.server.ts) · [類別及不變量驗收](tests/domain/ownership/direct-owners.test.ts) · [交易驗收](../../../tests/integration/ownership.test.ts)。管理歸附時，由[組織與團隊命令](application/commands/team/manage-teams.ts)查兩側帳戶、各自管理資格與版本。[條件寫入 Port](application/ports/out/team/manage-teams.ts)交付來源作用域及版本；[領域規則](../relationship/domain/relationship/affiliation.ts)產生組織 Patch。解除歸附與清除 Team Link 共用交易。

來源查詢與授權由 Bootstrap 在綁定交易中組裝。 [群組綁定契約](../../../docs/design/line/group/interaction.md)

**企業認證 P0。** [合成案例](tests/domain/enterprise/verification.test.ts)只驗證純轉移與結果適用性。正式企業尚未註冊審核 Operation。接入前 IAM 須提供當前委派與有效 Owner 資格，Account 須透過正式入口驗證單一待審、不可重用的案件識別、證據版本及來源世代、交易競爭、意圖重送、歷程、失權與重讀。詳見[政策及驗收](../../../docs/design/platform/review.md)。

### 合成企業審核試點

[私訊入口](../../bootstrap/operations/line-messaging/line-review.server.ts)依開發 Bot、申請人與審核員隔離案件。[儲存介面](../../infrastructure/persistence/account/firestore/review-trial.server.ts)在同一交易讀取最新案件與事件收據，接受時寫入案件、事件歷程和 LINE 待送工作。無效意圖只保留防重收據，查詢不寫入。派送前重驗設定與當前案件，失效工作停止派送。[整合驗收](../../../tests/integration/line-review.test.ts)

### 帳戶公開網址

`account.username.resolve` 是已登入的[唯讀 RPC](../../routes/functions/account/username/resolve-username.functions.ts)。`/:username` 以 LINE 登入後的實際 Principal 查核使用者公開檔案資格或組織目前成員資格。設定查詢仍限定本人與有效 Owner。不存在、已刪除、無權或缺少正反向綁定時不回傳目標。私有回應禁止 HTTP 快取。

[頁面](../../app/pages/profile/username-route.tsx)沿用 SPA。舊名稱及大小寫差異直接替換為現名，個人頁只保留 `tab=followers` 或 `tab=following`，不轉送任意查詢或錨點。組織頁提供已授權的工作區連結。穩定 ID 深層連結仍有效。[Repository](../../app/pages/repository/repository-slug-route.tsx) 與 [Team](../../app/pages/team/team-slug-route.tsx) 由 [Slug 命令與解析](application/commands/username/slug.ts) 核對目前世代和不可重派的歷史綁定。若重讀時版本或世代變更，舊草稿停用，取消後才能編輯目前資源。分享只使用已提交的名稱。[名稱與可見性](domain/username/README.md#spec-網址與可見性)區分匿名摘要及登入後的資源解析。

[account.address.list](../../routes/functions/account/addresses/list-addresses.functions.ts) 在同一唯讀快照按登入者查詢 1 至 100 筆目標。分批去重讀取目前 Username、Slug 與反向綁定，依原順序保留重複項。帳戶只回傳 Username，子資源須同時符合目前擁有者、世代、存取資格及兩段名稱，否則該項回傳 `null`。未登入或身分不符拒絕整批。導航結果不授予存取權，開啟時仍由目的頁重驗。

## 渠道綁定與交互

| 能力與用例   | 操作者、資源、授權及狀態效果                                                                       | 模型／用例、入口或 Port                                                                                                            | Adapter／組裝與驗收                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 管理群組綁定 | 具來源管理權的操作者用已驗簽事件產生的查核憑據選定資源、群組及能力。能力起點與綁定版本限制舊事件。 | [manage-line-group](application/commands/group-binding/manage-line-group.ts) · [契約](contracts/operations/group-binding.input.ts) | [接線](../../infrastructure/persistence/account/firestore/line-group-bindings.server.ts) · [驗收](../../../tests/integration/line-group-interaction.test.ts) |

有效綁定查核供對話模組取得當前群組及在席。Repository 群組派送需要綁定識別、能力時點及在席證據，綁定模組持有綁定設定及操作者。群組管理作用域查詢提供管理資格與資源世代。入口沿用群組設定與已驗簽 Webhook。[綁定查核](application/queries/group-binding/find-present-group-binding.ts)

## 個人提醒

[來源期限提醒](../../bootstrap/operations/account/reminder/source-reminder.server.ts) 提供讀取、訂閱、取消、清單及已讀；Account 在同一交易重驗來源資格、判斷 UTC 期限並提交應用內收據。[契約](contracts/operations/reminder/source-reminder.contract.ts) · [驗收](../../../tests/integration/source-reminder.test.ts)

[公告已讀](application/commands/read-receipt/mark-announcement-read.ts)在來源讀取的交易內核對當前版本後記錄。沿用 [既有收據鍵](../../infrastructure/persistence/repository/firestore/announcement-read.server.ts)，Content 公告與 Discussion 公告按種類隔離。`notificationThreads` 的實體集合由 Repository Adapter 維護，Account 負責個人已讀規則。

## 帳戶可見性

[管理入口](contracts/operations/ownership/manage-owners.contract.ts)以 `inspect` 取得版本和可見性，`visibility` 提交目標布林值與預期版本。[匿名摘要](contracts/operations/directory/read-public-summary.contract.ts)依[直接所有權規格](domain/ownership/README.md#spec-public-與-private)只回傳公開名稱。
