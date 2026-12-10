# iam

- **Responsibility**　成員資格、角色、邀請與授權決策。
- **Ownership**　IAM 維護資格與授權語意、邀請資料，Account 提供版本化的組織與成員事實。
- **Boundary**　認證提供可信 Principal，IAM 依來源資源事實授權，UI 切換不授予能力。
- **Dependencies**　依[Context 共通依賴](../AGENTS.md)。
- **Public API**　角色及邀請的 `contracts/index.ts`、組裝政策的 `contracts/application.ts` 與 Adapter 契約。
- **Placement**　授權政策在 `domain/authorization`，資格及邀請用例在對應 Application 模組。
- **Naming**　依本目錄 [language.md](language.md) 與父層構件規則。
- **Runtime**　繼承 Context 的共享業務核心與 Port 注入約束。
- **Verification**　依 [CONTEXT.md](CONTEXT.md) 選正式入口與測試，命令依父層 Verification。

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

## 不變量

- **MUST** `Membership` 負責成員資格、邀請、加入、退出、移除及恢復。
- **MUST** IAM 管理 Enterprise Member、Organization Member 及 Team Member 的成員資格、成員操作及授權判定。Account 頁面共用這些入口，成員清單與寫入讀取同一份資格資料。
- **MUST** `Membership` 必須具有明確的成員主體與歸屬範圍。
- **MUST** `Organization Team` 的個人成員必須具有該 `Organization` 的成員資格。
- **MUST** 評估 Outside Collaborator 時，必須具有有效直接協作授權，排除僅有摘要讀權者，即使操作者沒有組織成員資格。
- **MUST** `Role` 負責角色定義、權限配置及角色指派。
- **MUST** 角色指派的主體限 User 或符合資格的 Team。
- **MUST** `Role` 具有明確的作用範圍（Scope），自訂角色另定義狀態。
- **MUST** `Role` 支援內建角色與自訂角色。
- **MUST** `Permission` 定義對資源執行特定操作的能力。
- **MUST** `Policy` 定義跨層級的存取限制與治理規則。
- **MUST** `Membership` 與 `Role` 相互獨立，成員資格不直接等同於存取權限。
- **MUST** `Authorization` 統一評估直接授權、團隊授權、繼承權限、基礎權限、資源可見性與政策限制。
- **MUST** 不存在有效授權依據的操作預設拒絕（Default Deny）。

### 團隊視圖與來源授權

- **MUST** 以已驗證的 Principal 做存取決策。URL 中的 workspace、team 及帳戶切換只選擇視圖。
- **MUST** Repository 與 Project 的 Team 授權分別對資源記錄。團隊頁僅列有效授權關聯中操作者可讀的資源。組織頁按操作者的實際權限列出資源。
- **MUST** 讀取 Project 收錄的 Issue 時同時驗證 Project 及來源 Issue 的讀取權。將 Project 設為公開只變更 Project 的可見性，來源 Issue 仍須通過原有授權。撤權須影響清單、搜尋、計數、通知、匯出及快取。驗收人權限與 Issue 的執行或指派權分別檢查。[GitHub 專案可見性](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-visibility-of-your-projects)
- **MUST** 每筆角色指派記錄受指派主體與 Scope。依 Account 提供的歸屬事實判斷 Scope 是否涵蓋目標。[Account 規則](../account/AGENTS.md)

## 資源操作能力

- **MUST** Repository 依 GitHub 的 Read、Triage、Write、Maintain、Admin 區分操作能力。拆解至少 Triage，Issue 移轉須具備兩端操作所要求的能力。Maintain 與 Admin 的管理能力依操作分配。Project 的 Read 可讀取範圍內的項目，Write 可改收錄及專案欄位，Admin 管理 Project 授權及生命週期。適用基礎權限、直接指派和有效團隊指派後，再套用治理限制及受保護的細部操作規則。
- **MUST** 以命令所需能力檢查，Project Write 無權直接修改 Issue。履約驗收是明確能力。新增角色時須指出既有角色無法表達的操作能力。
- **MUST** 公開 Profile 摘要限已登入主體讀取，私人帳戶摘要限本人。
- **MUST NOT** 以 Follow 關係授予來源資源權限。

## 驗收

- **MUST** 驗收帳戶摘要政策時，分別核對已驗證本人、其他主體及缺少身分在公開與私人摘要的結果。[政策測試](tests/domain/authorization/can-read-account.test.ts)
