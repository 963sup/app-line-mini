# account

- **Responsibility**　帳戶、組織與團隊結構、Profile、Follow、成就及身分刪除流程。
- **Ownership**　帳戶與治理快照由 Account 保存，成員資格與角色決策依 IAM 契約。
- **Boundary**　資源移轉由 Repository／Project 用例執行，帳戶頁面由 App Features 組裝。
- **Dependencies**　依[Context 共通依賴](../AGENTS.md)。
- **Public API**　AccountDirectoryEntry、AccountOwnershipFacts 與公開 Profile 等具名契約。
- **Placement**　帳戶、團隊及治理用例置於對應業務模組，Follow 細則在 `domain/follow/AGENTS.md`。
- **Naming**　依本目錄 [language.md](language.md) 與父層構件規則。
- **Runtime**　繼承 Context 的共享業務核心與 Port 注入約束。
- **Verification**　依 [CONTEXT.md](CONTEXT.md) 選正式入口與測試，命令依父層 Verification。

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

## 不變量

- **MUST** `Account` 只允許 `User`、`Enterprise`、`Organization` 三種帳戶類型。
- **MUST** `User` 為個人帳戶及主要操作主體。
- **MUST** 帳戶模型支援獨立 Organization 與隸屬單一 Enterprise 的 Organization。同一 Enterprise 可包含多個 Organization。
- **MUST** `Team` 必須隸屬於 `Enterprise` 或 `Organization`。
- **MUST** Organization Team 的父團隊關係可為空。一旦設定，父子團隊須屬於同一 Organization。
- **MUST** 將 Enterprise Team 加入旗下 Organization 時，保留團隊原始歸屬。
- **MUST** `Account` 具有唯一且穩定的識別碼。更名時保留同一識別。
- **MUST** Account 擁有 Enterprise、Organization 與 Team 的結構。帳戶與 Members UI 位於 App Features，Members 經 IAM 公開入口讀取與變更成員資格。Repository 與 Project 各自在來源領域維護資源歸屬與移轉。
- **MUST** User 與 Organization 是 Repository 和 Project 的資源所有者。兩種關係分別維護。Organization 的有效 Owner、團隊管理者與資源協作者有各自的治理或操作權限。
- **MUST** 刪除 User 或 Organization 前檢查有效 Owner、成員關係與其名下的 Repository 和 Project，先完成交接或處理依賴。Organization 的並行治理寫入須維持至少一位有效 Owner。
- **MUST** 在移除個人檔案的原生交易登記 Firebase Auth 清理。工作以原 UID 識別，清理失敗或程序中斷時由排程接續。個人檔案移除後拒絕舊憑證存取。
- **MUST** 個人成就由 Account 判定。首次以完成理由關閉 Issue 時，徽章歸屬事件操作者；後續關閉保留首次授予時間。個人 Profile 只揭露徽章與日期。
- **MUST NOT** 建立循環父團隊關係。

## 驗收

- **MUST** 驗收私人摘要時，確認本人可讀，且指定他人帳號會在查詢前遭拒。[用例測試](tests/application/directory/read-account.test.ts)

[公開摘要](application/queries/profile/read-public-profile.ts)及[追蹤關係](application/commands/follow/set-follow.ts)由 Account 維護。

- **MUST** 讓 Repository 經 Account 契約讀取有效成員、Owner 及團隊世代。組織基礎角色沿用既有帳戶文件與版本。
