# Firebase 部署契約

- **MUST** 由根目錄 `firebase.json` 引用版本化 Rules 與索引，Emulator 驗收使用同一份 Rules。
- **MUST** Client 開放範圍由來源 Context 的公開資料契約推導，逐項限定路徑、操作者、操作及可寫欄位；未開放的路徑與操作維持拒絕。
- **MUST NOT** 為使查詢通過而放寬 Rules；Firestore 查詢條件須能證明所有可能結果符合讀取資格。
- **MUST** 複合索引依具名查詢的篩選、排序及分頁需求維護；移除前核對現有消費者。
- **MUST** Rules 變更以對應 Client 身分驗證允許及拒絕案例，涵蓋適用的匿名、跨所有者、欄位異動及查詢邊界；拒絕寫入須重讀確認資料未變。
- **MUST** 正式部署前核對目標 Firebase 專案、資料庫、Bucket 及本輪設定版本，部署後核對生效狀態。[Firebase 接線](../README.md)
