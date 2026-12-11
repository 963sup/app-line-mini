# Analytics 操作與 Port

組織 Insights 的 Widget 取得 Repository 與 Project 的各自授權清單，透過 Analytics 客戶端契約組成計數。純模型直接接收最小來源輸入，現行切片無出站 I/O Port。來源等待及失敗由既有畫面處理。

[消費者](../../app/widgets/organization/organization-insights.tsx) · [公開契約](contracts/client.ts) · [模型驗證](tests/domain/organization-visibility/visible-resources.test.ts)
