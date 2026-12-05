# Follow（追蹤）領域規則

- **MUST** 追蹤是 User 到 User 的有方向關係，以穩定的 `followerId` 與 `followedId` 識別。拒絕自我追蹤，每一方向至多一筆有效關係。追蹤與取消追蹤由 Account 用例處理，重送與並行寫入須維持唯一性。
- **MUST** Following（正在追蹤）與 Followers（追蹤者）依同一份關係查詢。Following 以頁面主人為追蹤者，Followers 以頁面主人為被追蹤者。
- **MUST** 寫入時以可信身分取得追蹤者。讀取清單與計數須套用現行的帳戶可見性及授權。追蹤關係不授予帳戶或資源存取權。

所有已登入使用者可讀現存 User 的公開摘要，欄位限平台 User ID 與顯示名稱。追蹤清單沿用公開摘要。

## Profile 入口

- **MUST** Profile 透過 Account 的公開介面組裝 `?tab=following` 與 `?tab=followers`。網址中的帳戶只定位頁面主人，操作者由 Session 取得。

[GitHub Following People](https://docs.github.com/en/get-started/exploring-projects-on-github/following-people)
