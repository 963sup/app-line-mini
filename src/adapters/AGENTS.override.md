# Adapter 遷移 · adapters

- **MUST** 先讀取並遵守同層 [AGENTS.md](AGENTS.md) 全部規則。
- **MUST** 每次只遷移一個具名操作。依 README.md 分流至 in 或 out，先列出正式呼叫端與來源 Port，再同步切換 Bootstrap、移除舊實作並更新依賴矩陣。禁止平行接線、跨方向匯入或放寬 SDK 限制。以 pnpm check:architecture 及該入口成功、拒絕與重送案例驗收。
- **MUST** 本範圍完成切換及驗收後移除此檔，長期規則留在所屬 AGENTS.md。
