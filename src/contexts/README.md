# 限界上下文目錄

領域不變量與設計約束的用語見[規範關鍵字](../../docs/architecture/requirement-keywords.md)。

各 Context 的能力與所有權見[子域清單](../../docs/architecture/subdomains.md)，跨域依賴見[共同規則](AGENTS.md)。

下方示意樹合併列出上下文骨架、功能生成器的輸出，以及可依業務需求建立的分類。

```plaintext
src/contexts/<context>/
├── domain/
│   ├── aggregates/
│   ├── entities/
│   ├── value-objects/
│   ├── events/
│   ├── services/
│   ├── repositories/
│   ├── policies/
│   ├── factories/
│   └── errors/
├── application/
│   ├── commands/
│   │   └── <operation>.ts
│   ├── queries/
│   │   └── <operation>.ts
│   ├── event-handlers/
│   └── ports/
│       ├── in/
│       └── out/
│           └── <operation>.ts
├── adapters/
│   ├── in/
│   │   ├── <operation>.input.ts
│   │   ├── <operation>.functions.ts
│   │   ├── <operation>.http.server.ts
│   │   ├── <operation>.line.ts
│   │   ├── http/
│   │   └── messaging/
│   └── out/
│       ├── <operation>.server.ts
│       ├── persistence/
│       ├── messaging/
│       └── external-services/
├── contracts/
│   ├── index.ts
│   └── events/
├── composition/
│   └── <operation>.server.ts
├── ui/
│   └── <operation>.tsx
├── tests/
│   ├── domain/
│   ├── application/
│   │   └── <operation>.test.ts
│   ├── integration/
│   └── contract/
├── CONTEXT.md
└── language.md
```

`context:new` 建立基本骨架及跨上下文公開入口 `contracts/index.ts`。`feature:new` 依功能決策選擇標有 `<operation>` 的檔案，例如查詢用例放在 `application/queries/`，有 UI 時才產生對應的 TSX。生成器直接將 adapter 檔案放在 `adapters/in/` 或 `adapters/out/`。樹中的協定與基礎設施子目錄可按需採用。

## 目錄規則

- **MUST** 用 Context 的通用語言命名領域檔案。內部事件放在 `domain/events/`。向其他 Context 公開時，於 `contracts/events/` 定義整合事件並由 `contracts/index.ts` 匯出。
- **MAY** 依協定和實作需要選用圖中的子目錄。

[上下文模板說明](../../docs/architecture/context-template.md) · [功能生成路徑](../../scripts/generate/feature-plan.ts)
