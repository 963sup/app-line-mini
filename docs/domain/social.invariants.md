# 公開資料與社交關係 · 不變量與驗收

驗收反例：改變追蹤方向，確認不產生反向關係或資源權限。

[模組清冊](README.md) · [領域模型](social.model.md) · [不變量](social.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

## 決策條件

- **MUST** Profile 呈現、狀態期限、Follow 方向、贊助頁刊登與收藏。登入主體由 IAM 確認，帳戶存在性由 Organization 維護。
- **MUST NOT** 從快取、路徑或外部識別推定有效資格。
- **SHOULD** 驗證相同要求重送、逾期狀態、他人隱私、失去組織管理權及收藏滿額。

- **MUST NOT** accept private preference commands through the public profile dispatcher.

<a id="ports"></a>

## 契約與驗收

沿用 account.profile.setFollow 與贊助頁 RPC。使用 users、accounts 既有欄位與 accountFollows。混合身分刪除的 Profile 入口維持原交易。

## Social 驗收限制

- **MUST** 禁止自我追蹤。收藏採集合語意，上限 100，新增時重驗刊登，撤下後仍可移除。贊助頁是個人或組織的外部連結。
- **MUST NOT** 在 Domain 直接查詢資料庫、系統時鐘或傳輸服務。
- **SHOULD** 對照[模型](social.model.md#model)驗證相同要求重送、逾期狀態、他人隱私、失去組織管理權及收藏滿額。

## User following

- **MUST** Verify relationship counts after repeated follow operations.

## Personal profile

- **MUST** Verify which fields are visible based on the reader's eligibility.

## Sponsor listings and bookmarks

- **MUST** Distinguish bookmarking from eligibility to manage listings.
