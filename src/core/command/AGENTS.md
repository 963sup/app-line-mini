# command

- **Responsibility**　表達改變狀態的意圖（預留）。
- **Ownership**　具名命令與合法狀態轉移歸來源 Context。
- **Boundary**　接收請求與成功提交有不同語意。
- **Dependencies**　不要求搭配 Query 或 Event。
- **Public API**　尚無匯出。
- **Placement**　只收已共用的命令協定。
- **Naming**　採動詞與受影響資源。
- **Runtime**　Handler 與分派由消費端執行。
- **Verification**　來源用例驗證成功、拒絕及適用的重送行為。
