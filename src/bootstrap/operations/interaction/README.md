# Interaction 操作組裝

[群組綁定操作](line-group-bindings.server.ts)將 Firestore 交易適配為 Interaction 綁定 Port。Webhook 呼叫查核及離群入口，群組設定 HTTP 經身分及資源管理權查核後呼叫綁定用例。Notification 透過同一組裝依賴取得綁定資料。

本目錄沿用[操作層規則](../../README.md)。入口、設定、操作範例及拒絕情境集中在[群組能力接入](../../../../docs/development/line-group-integration.md)。增加操作時由同一交易範圍注入所需 Port，並跑該指南的整合與瀏覽器驗收。

## 目錄樹

```text
interaction/
└── group-binding/
```
