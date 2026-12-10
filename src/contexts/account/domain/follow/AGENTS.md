# Follow（追蹤）領域規則

- **Responsibility**　Follow 有向關係與唯一性。
- **Ownership**　追蹤資格與雙向清單的關係語意。
- **Boundary**　Follow 不產生來源資源授權。
- **Dependencies**　繼承 Account 與 Context 的 Domain 依賴限制。
- **Public API**　`follow.ts` 的 canFollowProfile，跨層消費經 Account 契約。
- **Placement**　純領域模型留在此模組，I/O 與交易執行由 Application Port 及 Adapter 承接。
- **Naming**　Follow 與 Following／Followers。
- **Runtime**　共享純業務程式。
- **Verification**　依 Context 父層命令執行 `src/contexts/account/tests/integration/follow/set-follow.test.ts`，涵蓋下方不變量。

- **MUST** 追蹤是 User 到 User 的有方向關係，以穩定的 `followerId` 與 `followedId` 識別。拒絕自我追蹤，每一方向至多一筆有效關係。追蹤與取消追蹤由 Account 用例處理，重送與並行寫入須維持唯一性。
- **MUST** Following（正在追蹤）與 Followers（追蹤者）依同一份關係查詢。Following 以頁面主人為追蹤者，Followers 以頁面主人為被追蹤者。
- **MUST** 寫入時以可信身分取得追蹤者。讀取清單與計數須套用現行的帳戶可見性及授權。

追蹤清單沿用 Account 公開摘要，欄位限平台 User ID、顯示名稱及使用者填寫的 Bio、公司、地點與頭像網址。讀取主體資格依 [IAM 摘要政策](../../../iam/AGENTS.md#資源操作能力)。

[GitHub Following People](https://docs.github.com/en/get-started/exploring-projects-on-github/following-people)
