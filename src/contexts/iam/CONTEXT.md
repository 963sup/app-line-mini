# IAM

支援子域「存取與權限治理」。

Account 持有成員名冊 → IAM；Repository 持有單庫角色指派 → IAM；IAM → 判定操作者此刻能否對指定資源執行動作；IAM → 持有邀請與核銷決定。

[模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

成員與角色的有效性由 IAM 根據來源事實判斷。私人帳號摘要限 Session 本人。已登入者可讀取其他使用者的公開 Profile 摘要。匿名容器讀取另由來源用例驗證所有者已公開的投影。

參見[通用語言](language.md)與[帳號讀取契約](../account/application/queries/directory/read-account.ts)。

[資格異動用例](application/commands/membership/change-owner-eligibility.ts)將具名意圖與預期版本交給 Account。Account 在同一帳戶維持最後一位有效 Owner。

成員清單由 IAM 套用管理權並投影成員與團隊摘要。IAM 組裝接入 Account 提供的已版本化資料，查詢與異動共用同一資料來源。[成員查詢](application/queries/membership/read-members.ts) · [成員資格驗收](../../../tests/integration/team-membership.test.ts)

具名摘要讀權只涵蓋單庫摘要，不授予 Read 角色或成員資格。企業 Administrators 首版只列同時在企業直接名冊且具直接 Owner 指派者。[讀權決策](../relationship/domain/relationship/permission.ts) · [具名讀權驗收](../../../tests/integration/repository-named-access.test.ts)

IAM 持有 accessInvitations 與歷次重發紀錄。已驗證 Principal 可查本人收件匣或可治理範圍。邀請七日內可接受，接受、撤銷、重送均比對 attempt，重發保留前次紀錄。

- 邀請方式 （指定收件人）→ 站內 UID 收件匣；站內 UID 收件匣 （接受成員邀請）→ 單一帳戶成員資格；站內 UID 收件匣 （接受單庫具名邀請）→ 邀請有指定角色？。
- 邀請有指定角色？ （有）→ Repository 依邀請保存的角色寫入個人直接角色；邀請有指定角色？ （無）→ Repository 僅新增該庫具名摘要讀者；邀請方式 （儲存庫管理者建立）→ 七日單次分享連結。
- 七日單次分享連結 （持有人登入並主動接受）→ Repository 僅新增該庫具名摘要讀者。

單次連結只存憑證摘要，預覽不寫入。接受時同交易重驗受邀者、發起人現行資格、資源歸屬、移轉代次及期限，再經資料所有者契約寫入授權。連結核銷與新增直接讀者共同提交。

Outside Collaborator 至少在該組織一庫有有效個人直接角色，且無有效組織成員資格（含連結企業團隊）。僅摘要讀權不列入。[伺服器入口](../../routes/functions/access/access-invitations.functions.ts) · [邀請用例](application/commands/grant/access-invitation.ts) · [交易與分類驗收](../../../tests/integration/access-invitations.test.ts) · [瀏覽器驗收](../../../tests/e2e/named-access.spec.ts)

### 成員資格、直接授權與有效權限

撤銷 Owner 或移除成員均移除直接 Owner 身分。具名邀請的到期狀態、Repository 可讀性及成員資格由各自模型判定。[Account 名冊規則](../relationship/domain/relationship/ownership.ts) · [交易與驗收](ports.md)

單庫具名邀請可指定協作角色。個人庫接受 write，組織庫接受本平台目前的 Read、Triage、Write、Maintain、Admin。GitHub 的 Moderate 另有內容管理權限，採納時須先列出適用操作及其授權規則。[GitHub 組織庫角色](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization)

## 資源操作能力

以已驗證 Principal、資源與 Scope 決定有效權限，無有效依據即拒絕。成員資格與直接／團隊角色分開，角色指派只能授予符合範圍的 User 或 Team。組織團隊的個人成員也須具有組織資格；基礎權限、繼承、直接指派與政策限制共同決定操作資格。Follow、網址中的帳戶或視圖切換均無授權效果。

Repository 的 Read、Triage、Write、Maintain、Admin 按命令判定。拆解至少 Triage，移轉查兩端；Project 的逐專案 Read、Write、Admin 為目標設計；現行操作依專案及來源容器資格授權。Project Write 不能代為改寫 Issue；履約驗收另查明確能力。收錄項目的清單、計數、搜尋、通知、匯出及快取均服從兩端當下讀權。企業或組織授權的 Scope 經 Account 當前歸屬解析。[本人／他人／匿名政策驗收](../relationship/tests/domain/relationship/can-read-account.test.ts)

**模組決策。** IAM 保留資格異動與邀請核銷的用例及交易責任；純授權評估與關係模型由 [Relationship](../relationship/model.md) 提供。`../relationship/domain/relationship/invitation` 中的實體以「存取邀請」命名，實際授權寫入由來源所有者承接。[模型](model.md#資格與授權寫入的分工)

**能力與事實邊界。** 以來源授權事實判定某個 Actor 對已解析 Resource 的 Action 資格。邀請生命週期由 IAM 持有；名冊、直接 Owner 與庫角色分別由 Account 與 Repository 提供及寫入。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

## 平台審核資格（候選，未啟用）

[企業認證試點](../../../docs/design/platform/review.md)擬由 IAM 按已驗證 UID、審核類別、範圍與具名 Action 評估有效委派。平台營運方尚須核定首批委派權威、授予與撤回程序、有效期、利益衝突及無合格審核人時的處置。資格來源未確定前不開放任何人。企業 Owner、群組成員、通知收件人或其他領域的審核人均不自動取得資格。案件來源負責當前案件限制與提交時重驗。

## IAM 收斂目標與責任邊界

**架構決策（目標，尚未移交）。** 保留 Identity and Access Management（IAM）名稱，將現行 Account 的帳戶、身分與組織治理核心、Relationship 的身分與存取治理純模型，以及現行 IAM 的資格與邀請用例收斂為同一治理邊界，內部依能力分為 Account、Relationship、Access。判準是共同的身分、資格、授權生命週期及不變量，不是 Context 數量、目錄名稱或所有使用 User ID 的功能。現行七個 Context、權威寫入、公開契約與依賴准入維持至完成具名移交；本決策不等於已合併、已啟用新政策或新增權限。

### 目標所有權

| IAM 內部模組 | 承擔的業務責任與權威                                                                                                                                                         | 不由該模組承擔                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Account      | User、Enterprise、Organization 的身分、帳戶生命週期、名稱與身分綁定；識別所需 Profile 及本人帳戶設定；以各治理帳戶為根保存名冊、直接 Owner、Team、企業歸附、Team Link 及版本 | 企業策略與組織營運決策；人力資源配置、出勤、工時、資源內容與個人業務內容               |
| Relationship | 身分及治理關係的純語意、有效資格、角色／權限／授權語意、治理階層及歸附規則；明定兩端、Scope、生命週期及衍生條件                                                              | 獨立關係資料庫、通用 Graph 或 CRUD；來源資源歸屬、工作指派與業務關係的權威寫入         |
| Access       | 具名存取資格評估、成員資格／授權異動協調、邀請與核銷、授予／撤銷／委派的有效性及其可追溯歷史；以當前來源事實與具名 Action 判定存取                                           | 代替來源資源擁有者寫入其 Grant、決定業務合法狀態、授予未定的政策或開放原本不允許的操作 |

帳戶名稱或外部身分不得取代資源本身的穩定 ID；Team 不等於營運資源或人力排班。Account 的治理事實、Access 的邀請 Aggregate 與來源資源仍各有獨立一致性邊界，Relationship 不新增持久化根。跨模組共享的是具名語言和必要不變量，不是單一 Account/IAM 大聚合或全域角色表。

### 排除邊界與來源責任

- Repository、Project、Content、Resource 等業務來源持有資源識別、歸屬、生命週期、狀態、來源 Grant／角色指派及各操作的業務規則；IAM 評估治理資格、協調變更，不擁有來源事實或替代來源用例。Repository Issue 指派、父子／依賴圖、Project 收錄、財務核准與帳本、人力出勤與工時、文件引用及保存均屬相應來源。通用純關係規則可供來源使用，但不能由此將業務關係或專屬不變量移入 IAM。
- Account 現有 Follow、Gist、Sponsors、成就、推薦、個人提醒／公告已讀、資源目錄組合、群組綁定與業務能力窗口，以及企業認證案件等非核心或相鄰能力，不因現有路徑或關聯 User 就自動成為 IAM 職責。各自維持現行所有權；若要收斂、移交或保留為獨立模組，先按用途、不變量、消費者、交易與保存義務逐項裁定。登入身分綁定與群組業務綁定分開。 Group Binding 的技術橋接依[六邊形邊界](../../../docs/development/architecture.md#bridgeinbound-port-與-outbound-port)接入既有來源 Operation；不得因 Bridge 或現行 interaction Operation ID 另建 IAM.Interaction 或獨立 Context。其具業務生命週期的綁定事實在完成具名移交前仍由 Account 持有，與 IAM 資格和來源操作分別判定。
- Firebase Auth、LINE Token 驗證、憑證交換與外部傳輸屬信任邊界或 Integration；IAM 定義可信 Principal／外部身分與平台 UID 的業務映射、帳戶狀態及治理資格。LINE Rich Menu、App、Routes、SDK、Firestore、快取、搜尋、通知與 Bootstrap 不擁有授權政策，也不憑介面、渠道或衍生資料授權。

### 治理契約與驗收門檻

IAM 的對外契約回答「誰、以何種有效資格、在何 Scope、對哪項來源資源、能否提出具名 Action」；來源回答「本次業務意圖、前置條件、狀態轉移及結果是否成立」。依 [RG-01～RG-08](../domain-map.md#共同治理不變量) 守住來源權威、最小權限、原子性及歷史。

- **MUST** 身分、名冊、成員、直接 Owner、Team 世代、實際 Resource 與授權來源按其身分及當前版本評估；拒絕缺失、錯誤 Scope 或失效的必要授權依據，保留其他經證明仍合法的獨立授權來源。
- **MUST** 以可信 Actor、具名 Action 及來源當前狀態預設拒絕；區分目錄、摘要、完整讀取、異動及管理，明確匿名公開揭露；來源用例於充分一致性邊界重驗資格與業務政策，包括清單、計數、快取、事件派送、匯出和跨資源操作的各端讀寫權。
- **MUST** 維持名冊與直接 Owner 交集及至少一位有效 Owner，區分繼承資格、直接資格與摘要授權；邀請核銷、來源 Grant 和必要記錄共用 TransactionScope，撤銷、移轉、過期、世代及重送不得復活失效資格。
- **MUST NOT** 以集中治理為由引入平行名冊、複製來源 Grant、抹平來源語意的通用全域權限引擎、跨資源通用管理 API、獨立關係儲存、單一大聚合或存取結果作為新的授權權威。
- **MUST** 在實際移交前盤點 Account／Relationship／IAM 的所有模型與非治理能力、實際消費者、公開契約、唯一事實與交易邊界；核定逐項目的地、相容性與驗收，再以 TypeScript Native AST/LSP 和依賴檢查確認准入及無循環，使用正式入口測試跨作用域拒絕、撤權、最後 Owner 並行、邀請重送與原子核銷。Graphify 與 Oracles 可輔助查找依賴及反例，不取代來源契約或 Runtime 驗收。
- **MUST NOT** 將未驗收的目標當作已生效的事實移交、匯入准入或授權效果。
- **MUST** 維持已發布 Operation ID、HTTP/RPC/LINE 契約與必要資料及歷史的相容性；若需要破壞性變更或資料遷移，另依既有規則取得授權。

目標是內聚的 IAM 與模組自治，不預設最終 Context 數量。Account／Relationship 的其餘職責有明確歸屬並完成 [Context 演進與移交](../domain-map.md#evolution演進決策) 後，才可宣告收斂完成。
