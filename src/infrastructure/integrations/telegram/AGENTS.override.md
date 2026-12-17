# Adapter 遷移 · telegram

- **MUST** 先讀取並遵守同層 [AGENTS.md](AGENTS.md) 全部規則。
- **MUST** 拆分 webhook.server.ts 的入站驗證、意圖映射與出站呼叫。目標為 adapters/in/telegram 及 adapters/out/integrations。保留現有私聊命令範圍，驗證密鑰錯誤、非私聊及重送。不得順帶開啟新功能。
- **MUST** 本範圍完成切換及驗收後移除此檔，長期規則留在所屬 AGENTS.md。
