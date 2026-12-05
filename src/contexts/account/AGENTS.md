# Account

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

## 不變量

- **MUST** `Account` 只允許 `User`、`Enterprise`、`Organization` 三種帳戶類型。
- **MUST** `User` 為個人帳戶及主要操作主體。
- **MAY** `Enterprise` 可以包含多個 `Organization`。
- **MAY** `Organization` 可以獨立存在，也可以隸屬於一個 `Enterprise`。
- **MUST** `Team` 必須隸屬於 `Enterprise` 或 `Organization`。
- **MAY** `Organization Team` 可有父團隊。
- **MUST** 父子團隊屬於同一 `Organization`。
- **MUST NOT** 建立循環父團隊關係。
- **MAY** 將 `Enterprise Team` 加入旗下 `Organization`。
- **MUST** 加入後保留團隊的原始歸屬。
- **MUST** `Account` 具有唯一且穩定的識別碼。更名時保留同一識別。
- **MUST** Account 擁有 Enterprise、Organization 與 Team 的結構及帳戶頁面。Members 頁面透過 IAM 公開入口讀取與變更成員資格。Repository 與 Project 各自在來源領域維護資源歸屬與移轉。
- **MUST** 建立 Enterprise 或 Organization 時，在同一提交建立創建者的成員資格與直接 Owner 指派。
- **MUST** User 與 Organization 是 Repository 和 Project 的資源所有者。兩種關係分別維護。Organization 的有效 Owner、團隊管理者與資源協作者有各自的治理或操作權限。
- **MUST** 刪除 User 或 Organization 前檢查有效 Owner、成員關係與其名下的 Repository 和 Project，先完成交接或處理依賴。Organization 的並行治理寫入須維持至少一位有效 Owner。

個人成就由 Account 判定。首次以完成理由關閉 Issue 時，徽章歸屬事件操作者；後續關閉保留首次授予時間。個人 Profile 只揭露徽章與日期。

## 驗收

已驗收：本人讀取取得摘要；指定他人帳號時，在查詢帳號資料前拒絕。[用例測試](tests/application/read-account.test.ts)

[公開摘要](../../../docs/features/account.read-public-profile.md)及[追蹤關係](../../../docs/features/account.set-follow.md)由 Account 維護。
