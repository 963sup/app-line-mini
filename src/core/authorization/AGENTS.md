# authorization

- **Responsibility**　授權協定（預留）。
- **Ownership**　角色與權限屬 IAM，資源可見性依來源政策。
- **Boundary**　Principal 只證明身分；決策還須具備適用的資源與動作。
- **Dependencies**　依 Identity、Resource 的必要語意。
- **Public API**　尚無匯出。
- **Placement**　僅收跨域共用的授權協定。
- **Naming**　區分主體、資源、動作及決策。
- **Runtime**　政策查詢由用例接入。
- **Verification**　由消費端驗證允許、拒絕與撤權。
