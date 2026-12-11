# 0008 現行 LINE 身分如何解析到平台帳戶？

**已採納 · 2026-12-11。** 依本次指定的現行 LINE 範圍，延用已上線的主綁定、替代入口佐證和衝突拒絕規則，並以既有 Account 治理維持使用者與資源歸屬。

- LINE 資格經渠道驗證後，以渠道與 LINE Subject 找 Account 的主綁定，得到唯一平台 UID。Firebase 發證與 Session 使用這個 UID。替代入口只可佐證同一主綁定。
- 未登記者依現行註冊用例原子建立主綁定及使用者。替代綁定指向不同 UID 或主綁定缺失且替代綁定已存在時拒絕交換或註冊。不得以顯示名稱或組織關係推定同一人。
- LINE Actor 的帳戶識別由 Account 持有。進入組織或資源後，IAM 依平台 UID、源帳戶名冊、有效 Owner 及來源 Grant 逐動作判定。身分綁定與組織／資源歸屬有各自的版本與異動命令。

驗收以同一經驗證 LINE 身分重登取得相同 UID、兩個入口一致、衝突拒絕且無新綁定，以及撤權後無法透過原 Session 取得原操作資格為準。

[來源章程](../../../src/contexts/account/CONTEXT.md) · [LINE Binding](../../../src/contexts/account/domain/identity/line-binding.ts) · [操作與驗收](../../../src/contexts/account/ports.md) · [決策索引](../README.md)
