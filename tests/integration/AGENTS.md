# 整合驗收

- **MUST** 在隔離 Emulator 重讀重送、並行及拒絕後的權威資料；跨資源測試用不同 Owner 或 Repository 作對照。
- **MUST** Security Rules 使用對應 Client 身分驗證。[測試接線](../support/firestore.ts)
- **MUST NOT** 將會繞過 Rules 的 Admin SDK 當作 Rules 驗收證據。
