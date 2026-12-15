# IAM

支援子域「存取與權限治理」。評估某人此刻能否在特定資源執行某動作，擁有邀請與核銷決定。成員名冊及單庫角色指派各由 Account 與 Repository 持有。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

成員與角色的有效性由 IAM 根據來源事實判斷。私人帳號摘要限 Session 本人。已登入者可讀取其他使用者的公開 Profile 摘要。匿名容器讀取另由來源用例驗證所有者已公開的投影。

參見[通用語言](language.md)與[帳號讀取契約](../account/application/queries/directory/read-account.ts)。

[Owner 異動契約](application/commands/membership/change-owner-eligibility.ts) 定義同帳戶的成員資格與直接指派如何共同維持最後一位 Owner。

成員清單由 IAM 套用管理權並投影成員與團隊摘要。IAM 組裝接入 Account 提供的已版本化資料，查詢與異動共用同一資料來源。[成員查詢](application/queries/membership/read-members.ts) · [成員資格驗收](../../../tests/integration/team-membership.test.ts)

具名摘要讀權只涵蓋單庫摘要，不授予 Read 角色或成員資格。企業 Administrators 首版只列同時在企業直接名冊且具直接 Owner 指派者。[讀權決策](domain/authorization/can-read-repository.ts) · [具名讀權驗收](../../../tests/integration/repository-named-access.test.ts)

指定收件人的邀請使用站內 UID 收件匣。儲存庫管理者也可建立七日有效的單次分享連結；連結持有人需登入並主動接受，只取得該庫摘要讀權。IAM 只保存憑證摘要，預覽不寫入，核銷與新增直接讀者共用交易。IAM 擁有 accessInvitations 與每次重發的紀錄；受邀範圍為一個帳戶成員資格或一個 Repository 的具名授權。邀請七日內可接受。接受、撤銷及重送比對 attempt，重發保留前次紀錄。接受時在同一交易驗證受邀者、發起人現有資格、資源歸屬、移轉代次及期限，再經資料所有者的契約寫入授權。查詢以已驗證 Principal 決定本人收件匣或可治理範圍。

Outside Collaborator 須在組織旗下至少一個儲存庫具有有效的個人直接角色，且不具組織有效成員資格。分類時一併計入連結企業團隊提供的成員資格。僅有摘要讀權者不列入。[伺服器入口](../../routes/functions/access/access-invitations.functions.ts) · [邀請用例](application/commands/grant/access-invitation.ts) · [交易與分類驗收](../../../tests/integration/access-invitations.test.ts) · [瀏覽器驗收](../../../tests/e2e/named-access.spec.ts)

### 成員資格、直接授權與有效權限

撤銷 Owner 移除直接 Owner 身分，移除成員一併移除直接 Owner 身分。具名邀請的到期狀態、Repository 可讀性及成員資格由各自模型判定。[領域實作](domain/membership/owner-eligibility.ts) · [相關構件](domain/authorization/can-read-repository.ts) · [交易與驗收](ports.md)

單庫具名邀請可指定協作角色。個人庫接受 write，組織庫接受本平台目前的 Read、Triage、Write、Maintain、Admin。GitHub 的 Moderate 另有內容管理權限，採納時須先列出適用操作及其授權規則。接受未指定角色的具名邀請或單次分享連結時，Repository 新增具名摘要讀者。接受指定角色的邀請時，Repository 依該次邀請保存的角色寫入個人直接角色。[GitHub 組織庫角色](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization)

## 資源操作能力

以已驗證 Principal、資源與 Scope 決定有效權限，無有效依據即拒絕。成員資格與直接／團隊角色分開，角色指派只能授予符合範圍的 User 或 Team。組織團隊的個人成員也須具有組織資格；基礎權限、繼承、直接指派與政策限制共同決定操作資格。Follow、網址中的帳戶或視圖切換均無授權效果。

Repository 的 Read、Triage、Write、Maintain、Admin 按命令判定。拆解至少 Triage，移轉查兩端；Project 的逐專案 Read、Write、Admin 為目標設計；現行操作依專案及來源容器資格授權。Project Write 不能代為改寫 Issue；履約驗收另查明確能力。收錄項目的清單、計數、搜尋、通知、匯出及快取均服從兩端當下讀權。企業或組織授權的 Scope 經 Account 當前歸屬解析。[本人／他人／匿名政策驗收](tests/domain/authorization/can-read-account.test.ts)

**模組決策。** 保留授權評估、資格異動及邀請核銷三組責任。`domain/access-invitation` 中的實體以「存取邀請」命名，實際授權寫入由來源所有者承接。[模型](model.md#資格與授權寫入的分工)

**能力與事實邊界。** 以來源授權事實判定某個 Actor 對已解析 Resource 的 Action 資格。邀請生命週期由 IAM 持有；名冊、直接 Owner 與庫角色分別由 Account 與 Repository 提供及寫入。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

## 平台審核資格（候選，未啟用）

[企業認證試點](../../../docs/design/platform-review.md)擬由 IAM 按已驗證 UID、審核類別、範圍與具名 Action 評估有效委派。平台營運方尚須核定首批委派權威、授予與撤回程序、有效期、利益衝突及無合格審核人時的處置。資格來源未確定前不開放任何人。企業 Owner、群組成員、通知收件人或其他領域的審核人均不自動取得資格。案件來源負責當前案件限制與提交時重驗。
