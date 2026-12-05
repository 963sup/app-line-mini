# account

提供平台帳號摘要。使用者以平台 Session 進入，Account 先取得 IAM 決策，再讀取既有使用者紀錄。

參見[通用語言](language.md)與[帳號讀取契約](../../../docs/features/account.read-account.md)。

[Owner 異動契約](../../../docs/features/account.manage-owners.md) 定義同帳戶的成員資格與直接指派如何共同維持最後一位 Owner。

工作區更新保留穩定 ID。刪除由有效 Owner 以當前版本執行，仍有專案、儲存庫或旗下組織時回報衝突。團隊更名維持原歸屬，仍有子團隊或組織連結時拒絕刪除。[操作與驗收](../../../docs/architecture/resource-lifecycle.md)

[公開 Profile](../../../docs/features/account.read-public-profile.md) 向已登入的使用者提供可定位的 User ID 與顯示名稱。Follow 在 Account 中形成有方向的關係，寫入僅限 Session 本人；私人帳戶與來源資源沿用各自授權。
