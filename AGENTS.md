# 專案指引

以 LINE MINI App 的實際入口交付可驗證的業務能力。依目標檔案讀取祖先及本地 AGENTS.md，規則層級依[規範關鍵字與繼承](docs/architecture/requirement-keywords.md)。

## 能力、語言與依賴

- **MUST** 以操作者、資源、意圖、可觀察結果及不變量定義用例，使用來源 Context 的通用語言區分 Actor、Owner、Member、Role 與 Permission。
- **MUST** 每項業務事實由單一 Context 維護。依賴朝領域核心，跨域使用提供方的公開契約。Integration 維護平台與 SDK，Composition 組裝依賴，Route 接入頁面與協定，各入口共用業務用例。[跨域規則](src/contexts/AGENTS.md)
- **MUST** 在可信邊界驗證輸入、身分與存取權。IAM 擁有授權決策，來源 Context 保護狀態轉移及相依寫入的原子性。

- **MUST** 全庫禁止錯誤封裝。發現既有封裝時，必須主動移除並確認受影響的呼叫端仍能取得原始錯誤。傳遞或重新拋出錯誤時保留原始錯誤物件，禁止以自訂錯誤或通用提示取代。跨程序及 UI 入口保留並呈現原始名稱、訊息及可公開的錯誤碼，排除權杖、個資與請求內容。

## 技術基準

- **MUST** Firebase Auth UID 識別操作者，Firestore 保存業務事實。客戶端存取受 Security Rules 約束，特權操作由伺服器用例授權。[Firebase 規則](src/integrations/firebase/AGENTS.md)
- **MUST** Router 管理網址與載入，Start Server Functions 接入應用內的伺服器用例，Server Routes 承接外部 HTTP 契約。Firestore Snapshot 驅動 TanStack DB，Query 快取非訂閱查詢，Form 管理表單。每個查詢範圍共用一條資料路徑。[TanStack 使用規則](docs/architecture/tanstack.md#使用規則) · [切換約束](docs/architecture/firebase-migration.md)

## 決策、生成與驗收

- **MUST** 依使用者指定的完整範圍逐項核對驗收證據。進度更新後接續下一個未驗收項目；測試失敗時追查原因並重跑。遇到外部阻礙先完成其餘可執行工作，僅在驗收完成、使用者要求停止，或剩餘工作皆需外部條件時結束，並說明具體依賴。

- **MUST** 核對目標工作樹與既有變更。用共用索引定位所有者、入口及依賴，用原生 TypeScript LSP 查證影響結論的符號。索引失效時重建，變更後回查受影響的呼叫端。[共用上下文](docs/architecture/shared-context.md)
- **MUST** 從構件目錄選擇必要構件。單一構件用 `component:new`，完整操作先用 `feature:new --plan` 核對契約、所有者、重用及入口，已登記契約用 `feature:sync`。手寫與生成程式共用架構檢查。[構件目錄](docs/architecture/component-matrix.md) · [生成指引](docs/architecture/feature-generation.md)
- **MUST** 從正式入口驗收成功、拒絕、重讀及適用的重送和並行。Firebase 使用全新 Emulator 與帳戶驗證規則，腳手架以隔離產物驗證。全量驗證、提交與發布依[開發指令](docs/architecture/commands.md)。

<!-- intent-skills:start -->

## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->
