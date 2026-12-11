# Dependency Composition

- **MUST** 依 [Dependency 導覽](README.md) 將具名 provider 依來源所有者及協作能力安置，使用來源 Port 與同一交易 Scope 組合強一致工作。
- **MUST NOT** 將其他 Context 的集合所有權、來源業務政策、請求 Principal 或可變交易狀態收斂至通用全域 provider。
- **MUST** 變更 provider 時核對集合所有權、傳遞依賴、交易回滾及適用的重送或並行驗收。

- **MUST NOT** 直接操作 Firestore 集合或文件；持久化由來源 Infrastructure Adapter 承接。
