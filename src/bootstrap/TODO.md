# bootstrap · 架構待辦

## 待驗證 · 核對工作流程識別碼的實作歸屬

[manual-workflow.server.ts](dependencies/repository/firestore/repository-manual-workflow.server.ts) 在組裝層用 SHA-256 編碼 repositoryId、snapshotWorkflow 和 key，並將 occurrenceId 注入自動與排程用例。這超出單純選擇依賴，尚無重複執行的證據。

- [ ] 確認[來源用例](../contexts/collaboration/application/repository-manual-workflow.command.ts) 負責識別語義。評估把雜湊實作交由技術模組提供，組裝層只負責注入。若保留現況，記錄這項例外。

**驗收方式**　固定既有輸入與摘要作相容性案例。任何調整都須保留原有序列化、摘要與重播識別。

## OpenAI

- [x] 更新五個組裝模組，移除舊版 OpenAI 入口。
