# 開發指南

- **Responsibility**　提供可重現的開發及驗收步驟。
- **Ownership**　工具使用、版本核對、架構實作矩陣與操作清冊。
- **Boundary**　指南以鎖定工具與可觀察結果為準，歷史檢查點須標明基準。
- **Dependencies**　`package.json`、鎖檔、工具設定與正式入口。
- **Public API**　[開發指南索引](README.md)及各主題章節。
- **Placement**　依工具或開發問題選對應文件。
- **Naming**　採工具或能力名稱，維持被引用錨點。
- **Runtime**　命令標明根目錄、環境、前置服務與寫入範圍。
- **Verification**　檢查連結與 scripts，Operation 清冊用 `pnpm check:contracts`。

- **SHOULD** 開發指南從一個具體任務連到專案入口、可執行命令與可觀察結果。變更路徑或命令後，核對相對連結、章節錨點與現行 scripts。[專案命令](../../package.json)
