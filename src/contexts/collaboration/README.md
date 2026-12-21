# collaboration

[領域索引](../../../docs/domain/README.md) · [架構](../ARCHITECTURE.md) · [區域規則](AGENTS.md)

## 儲存庫與協作

[模型](../../../docs/domain/repository.model.md) · [不變量與驗收](../../../docs/domain/repository.invariants.md)

## 專案與收錄

[模型](../../../docs/domain/project.model.md) · [不變量與驗收](../../../docs/domain/project.invariants.md)

## 目錄操作能力

Repository 的完整目錄列提供寫入、擁有者設定、存取管理與維護設定能力。摘要列不揭露這些欄位。Discussion 的管理能力已包含封存限制。Project 個人與組織目錄都提供建立、管理與連結能力，連結另需儲存庫端允許。這些欄位只供畫面顯示，提交時仍由來源重新授權。

## 程式片段

[模型](../../../docs/domain/gist.model.md) · [不變量與驗收](../../../docs/domain/gist.invariants.md)

## Adapter entry points

- [Issue closure notifications](adapters/outbound/messaging/line/messaging-line-issue-closure.server.ts) convert Repository-approved targets into bilingual messages and redelivery identities.
