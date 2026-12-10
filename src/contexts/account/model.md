# Account 領域模型

## 帳戶治理與身分

Account 的組織或企業帳戶是治理聚合根。以帳戶 ID、版本、成員、直接 Owner 及 Team 快照做一次決策。Team ID 在其歸屬下定位實體；parentTeamId 是同組織內的一條關係。更換父團隊須檢查祖先，移除成員同時處理 Owner 資格。Account 定義至少保留一名有效 Owner 的不變量；IAM 評估操作者資格與資格異動，兩方透過同一版本化儲存介面提交。[所有權](domain/ownership/ownership.ts) · [治理服務與條件寫入](application/services/ownership/ownership.ts) · [父團隊](domain/team/parent-team.ts) · [治理交易](../../infrastructure/persistence/account/firestore/ownership.server.ts)

LINE 身分解析以主綁定決定是否已註冊，替代識別與主 UID 不一致時停止。個人檔案刪除與 Auth 清理工作一併登記，外部身分移除失敗可接續。Core 提供 Principal 形狀，驗證 Token、簽發及刪除 Auth 使用者由技術 Adapter 執行。[身分政策](domain/identity/line-binding.ts) · [清理用例](application/commands/identity/delete-firebase-identity.ts)

## 個人資源與衍生事實

Gist 以 ID 識別，欄位內容、公開性及 revision 共同描述一版。單一帳戶的 Gist 庫是容量邊界；建立檢查 30 筆上限，編刪檢查該筆版本。建立沒有公開的請求識別，回應遺失須先查列表。Profile Status 依期限與觀看者解析。Follow 是不同 UID 的有向關係。首次 Issue 成就消費 Repository 已提交的關閉事實並保留首次結果；來源 Issue 的歷史仍歸 Repository。[Gist](domain/gist/gist.ts) · [Profile](domain/profile/status.ts) · [Follow](domain/follow/README.md) · [成就](domain/achievement/issue-achievement.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)
