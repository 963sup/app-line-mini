# Interaction Feature

[現行架構 · 職責與驗收矩陣](../../../../docs/development/architecture.md#職責與驗收矩陣)

公開入口延遲載入 LINE 群組整合 → 頁面傳入選定資源與目前 subject；頁面傳入選定資源與目前 subject → 同一 HTTP 設定入口；同一 HTTP 設定入口 → 查詢、綁定、停用及解除；同一 HTTP 設定入口 → 僅呈現伺服器允許的能力。

[index.ts](index.ts) · [群組綁定](group-binding/line-group-notifications.tsx)

繼承[Feature 規則](../AGENTS.md)。頁面位置、表單操作、設定契約、失敗案例及驗收見[群組能力接入](../../../../docs/development/integrations/line/group-integration.md)。新增資源頁的入口時，重用公開 Feature 與同一資源契約。
