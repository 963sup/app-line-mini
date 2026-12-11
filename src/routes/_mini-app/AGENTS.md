# MINI App Routes

- **MUST** 依 [頁面路由導覽](README.md) 維護 Directory Routes、具名路徑及 Search 驗證，經公開 Page／Layout／Feature 接入畫面及導航。
- **MUST NOT** 在 Loader 或 BeforeLoad 執行寫入，或以 URL、工作區選擇及客戶端狀態取代來源授權。
- **MUST NOT** 在路由維護來源業務表單、Mutation、資料持久化或跨域業務流程；不手改生成路由樹。
- **MUST** 變更定位或導航時驗收正式建置、深層連結、重載及適用身分切換。
