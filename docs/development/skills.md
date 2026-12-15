# Skills

技能提供任務專屬的操作知識。專案的 `skills` CLI 管理外部技能副本，Codex 負責探索與載入技能。TanStack 把套件技能隨依賴發布，使用 [Intent](tanstack.md#intent) 查詢。

依[任務索引](README.md#任務路由矩陣)選用與任務相符的技能，按需載入其指引及相關參考資料；核對所假定的版本、權限與環境。以下 CLI 操作只適用於技能安裝、復原、更新或診斷，不是一般開發的前置流程。

- **查安裝狀態**：執行 `pnpm exec skills list` 查看 CLI 可見的專案技能。Codex 也可從連線環境取得技能。
- **依鎖檔復原**：先用 `pnpm exec skills install --frozen-lockfile --dry-run` 預覽範圍，確需復原時執行 `pnpm exec skills install --frozen-lockfile`。
- **安裝或更新技能**：檢查上游來源、授權、內容與工具權限，核對 `skills-lock.json` 的來源、提交、路徑與雜湊。CLI 版本由 pnpm 鎖檔管理。

安裝、復原或更新後，以 CLI 核對清單、用 Codex 載入技能，並確認技能指令符合專案設定。涉及套件範例時，以 [Context7](context7.md) 和鎖定版本驗證。

[技能鎖檔](../../skills-lock.json) · [Codex Skills](https://developers.openai.com/codex/skills) · [Skills 1.10.1](https://github.com/vercel-labs/skills/tree/v1.10.1)
