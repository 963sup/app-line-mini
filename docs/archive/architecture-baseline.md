# 架構驗收基準

程式快照為 `6f544148a09fab10427d74d7f52299d73aad8279`，Git tree 為 `b26239a5835dace29a9311d52155ce50eccc9729`。驗收在獨立 worktree 的 `architecture/baseline` 分支執行。父提交 `08202882445ef50bb8cb0fea1ddc5f8f464f567b` 已包含目錄重構。本次程式提交只修改操作產生器及其反例測試。基準文件在驗收後以獨立文件提交記錄該 SHA。

## 範圍與所有權

以[系統架構圖](../architecture/system-architecture-overview.svg)、[搬移清冊與例外](context-structure.md)及[新增檔案規範](../development/context-structure.md)為準。以 Git 追蹤路徑逐筆比對實施後清冊，兩者同為 1,002 個檔案，差集為空。8 個 Context 按既有分層與業務模組維護。保留框架路由、生成入口、公開契約、shadcn registry 路徑及 Automation 佔位檔的理由由搬移清冊維護。

起始時，共享工作樹有 32 筆已追蹤檔案修改、6 筆未追蹤項目，索引為空。內容涉及 Operation 契約與 HTTP 回應、生成器、瀏覽器測試、工具設定及工程指引。Git 未提供未提交檔案的作者身分，因此以父提交劃定納入範圍。兩個 worktree 之間沒有移植未提交的變更。

## 證據與結果

| 項目             | 固定快照的驗收證據                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 檔案責任與依賴   | 架構驗證器檢查 743 個 TypeScript 檔案。AST 視圖內的 692 個模組、1,716 筆相依、43 筆集合所有權、710 筆持久化呼叫與搬移後比對資料一致，逐筆比較僅忽略行號。模組比對包含匯出與框架入口。                                                                                                                                                                                                                |
| 跨域與資料所有權 | LSP 從 Repository 組裝解析 firestoreRepositories、readResourceOwnerAccess、repositoryName 的定義與引用，分別定位至 Repository Adapter、IAM 公開伺服器入口及 Repository Domain。公開契約、Security Rules 與業務程式相對父提交的 Git 差異為空。[Repository 組裝](../../src/bootstrap/operations/repository/repository/repositories.server.ts)                                                          |
| 授權與交易       | 具名讀者、直接網址、撤權、Contract 與 Attendance 權限隔離由入口測試驗證。ast-grep 找到 Contract Adapter 的兩處 db.runTransaction；跨域寫入原子性由 Emulator 的提交與回滾測試驗證。[具名存取](../../tests/integration/repository-named-access.test.ts) · [生命週期](../../tests/integration/resource-lifecycle.test.ts)                                                                               |
| 反例             | 測試將 command 放到分類外層、將 entities 放到 domain 第一層、跨 Context 匯入私有 Domain、讓入站 Adapter 繞過 Port；驗證器拒絕並能辨識正確位置。Scaffold 過去會為 common 生成檔案；修正後，正式生成與預覽皆拒絕 common、utils、helpers、misc、shared，且不建立目標目錄。[邊界反例](../../tests/architecture/boundaries.test.mjs) · [產生器反例](../../tests/architecture/scaffold-operation.test.mjs) |
| 圖譜與封裝       | Graphify 重建 3,708 個節點、10,912 條邊、163 個社群；94 個檔案未抽取到符號。Repomix 封裝 922 個來源、測試、腳本與架構檔案。資源存取及交易另由 AST、來源與測試核對。                                                                                                                                                                                                                                  |
| 本地全量驗收     | pnpm verify:full 結束碼 0。架構、API 文件、格式、lint、型別、建置與 bundle 預算通過。Node 測試 141 項、主要 Playwright 49 項、Firebase 身分 2 項、Firebase Playwright 3 項、Rich Menu Playwright 1 項均通過。驗收前後 git status --porcelain 為空，HEAD 與 tree 一致。                                                                                                                               |

## 重現環境與適用範圍

Git 2.56.1、Node 24.22.3、pnpm 11.25.0、TypeScript Native LSP 7.0.2、ast-grep 0.51.3、Graphify 0.9.126、Repomix 1.19.0、Firebase CLI 15.38.1、Java 21.0.13、Playwright 1.65.2。驗收依鎖檔離線安裝依賴；Firebase Auth、Firestore 與 Storage 使用獨立測試連接埠及 demo 專案，LINE 使用專案模擬器。

在乾淨 worktree 檢出程式快照，依鎖檔安裝，執行 `VERIFY_FORMAT_BASE=08202882445ef50bb8cb0fea1ddc5f8f464f567b pnpm verify:full`。與其他驗收並行時，以 FIREBASE_EMULATOR_CONFIG 與 LINE_TEST_PORT 選擇獨立連接埠。架構視圖可用 `node tests/architecture/architecture.ts --view` 重建。

正式 Firebase 部署、實際 LINE 服務與共享工作樹的未提交功能尚未驗證。新增業務名稱是否屬於正確聚合，仍須依來源 Context 的業務規則審查；自動規則只約束可檢查的路徑、匯入、資料所有權與已定義的不變量。
