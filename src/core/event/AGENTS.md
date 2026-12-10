# event

- **Responsibility**　表示已發生的事實（預留）。
- **Ownership**　事件內容與發生條件歸來源 Context。
- **Boundary**　Repository 事件及其 Event Bus Port 留在來源契約。
- **Dependencies**　不要求依賴發布者或訂閱者。
- **Public API**　尚無匯出。
- **Placement**　僅收實際共用的事件語意。
- **Naming**　以已發生的事實命名。
- **Runtime**　提交、投遞及重送由來源用例與 Adapter 協作。
- **Verification**　來源驗證事件與狀態一致，投遞端驗證適用的重送行為。
