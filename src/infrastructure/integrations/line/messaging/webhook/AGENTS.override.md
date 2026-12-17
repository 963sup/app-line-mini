# Adapter 遷移 · webhook

- **MUST** 逐一核對 signed-body、payload、protocol 與 receive。將可獨立測試的意圖轉換移至 adapters/in/line。原始內容先驗簽，可靠收件成功後才確認。驗證錯誤簽章、批次部分失敗與重送。
- **MUST** 本範圍完成切換及驗收後移除此檔，長期規則留在所屬 AGENTS.md。
