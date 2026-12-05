# Stars（星標）領域規則

- **MUST** 星標是 User 對 Repository 的關係，以穩定的 `userId` 與 `repositoryId` 識別。同一組關係至多有一筆有效星標。加星、取消星由 Repository 用例處理，重送與並行寫入須維持唯一性。
- **MUST** 寫入時以可信身分取得操作者，並檢查目標 Repository 的存取權。星標不授予資源存取權。
- **MUST** Repository 提供星標狀態、星數與個人的星標儲存庫清單。清單、摘要與相關計數須遵守目前的來源授權，避免揭露不可讀的儲存庫。
- **MUST** Profile 透過 Repository 的公開介面組裝 `?tab=stars`，查詢對象為頁面主人的帳戶 ID，讀取權依目前操作者評估。

[GitHub Stars](https://docs.github.com/en/get-started/exploring-projects-on-github/saving-repositories-with-stars)
