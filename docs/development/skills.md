# Skills

技能提供任務專屬的操作知識。專案的 `skills` CLI 管理外部技能副本，Codex 負責探索與載入技能。TanStack 把套件技能隨依賴發布，使用 [Intent](tanstack.md#intent) 查詢。

1. 開始任務時依[根層規則](../../AGENTS.md#官方-agent-工具)選取相符且可用的官方技能。依任務核對技能所假定的版本、權限與環境。
2. `pnpm exec skills list` 查看專案安裝狀態。`pnpm exec skills install --frozen-lockfile --dry-run` 預覽依技能鎖檔復原的範圍。確需復原時執行 `pnpm exec skills install --frozen-lockfile`。
3. 有意變更技能時，檢查上游來源、授權、內容和工具權限，再核對 `skills-lock.json` 的來源、提交、路徑與雜湊。CLI 自身的版本由 pnpm 鎖檔管理。Codex 可用技能也可能由連線環境提供，`skills list` 報告的是 CLI 看見的安裝範圍。
4. 驗收以 CLI 可列出預期技能、Codex 能載入對應內容，以及技能指令和專案當前設定相符為準。套件範例另以 [Context7](context7.md) 和鎖定版本驗證。

[技能鎖檔](../../skills-lock.json) · [Codex Skills](https://developers.openai.com/codex/skills) · [Skills 1.10.1](https://github.com/vercel-labs/skills/tree/v1.10.1)
