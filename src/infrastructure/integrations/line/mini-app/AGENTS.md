# LINE MINI App

- **MUST** 在瀏覽器 hydration 後、改寫 LIFF callback URL 前完成初始化；並行呼叫共用初始化，失敗後允許重試。
- **MUST** 依公開入口設定選擇 LIFF ID 與官方 URI；入口提示只控制初始化，不作為伺服器身分或授權證據。
- **MUST** 區分外部瀏覽器待登入、LINE Client 工作階段失效及取得 ID Token 的狀態，保留原始目的頁。
- **MUST** Service Message Session 綁定經驗證的 subject，檢查有效期與剩餘次數，並以條件寫入排除並行領取；通知權杖不得出現在公開結果。
- **MUST** 依平台回應更新 Session；明確拒絕與投遞結果未確認分別處理，不自動重送結果未確認的通知。
- **MUST** 變更入口、身分交換或通知 Session 時，驗證適用的登入、拒絕、並行及失敗語意。[LINE 指南](../../../../../docs/development/line.md)
