# adapters · 架構待辦

## 文件缺口 · 釐清出站映射與實際儲存的分界

[目標樹](ARCHITECTURE.md) 的 out/persistence/ 與 [Infrastructure 的 persistence/](../infrastructure/ARCHITECTURE.md) 都涉及資料轉換。[group-sources.ts](out/persistence/persistence-group-sources.adapter.ts) 只從 GroupBinding 選取出勤或通知需要的欄位。

- [ ] 將消費端最小欄位映射與 Firestore 文件編解碼分開描述。前者留在出站轉接器，後者與原生交易留在 Infrastructure。

**驗收方式**　出勤映射只帶出 check-in-out，通知映射只帶出 issue-closed。兩者都不匯入 SDK 或洩露管理主體。

## OpenAI

- [x] 將工序模板、工項及工序候選的任務規格移至 out/recognition/。
