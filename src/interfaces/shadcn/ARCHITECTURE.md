# UI 原語 · 目標架構

依元件、互動與純工具分組，讓不同業務畫面共用同一套基礎控制項。

## 目標目錄

```text
src/interfaces/shadcn/
├── components/  基礎元件
│   └── ui/  Base Nova 控制項與無障礙互動
├── hooks/  與業務無關的介面行為
└── lib/  樣式合併與純工具
```

## 依賴邊界

components/ui 可使用 hooks 與 lib。底層工具不反向匯入元件。外部依賴限必要 UI 套件。

## 歸屬範例

對話框處理焦點與鍵盤行為。刪除資源的確認文案、權限與提交由 App 及來源用例負責。

## 責任與依賴

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[Registry configuration] --> B[Base Nova source]
    A --> C[CSS entry point and aliases]
    D[components/ui primitives] --> E[Shared UI utilities in hooks and lib]
```

[Registry 設定](../../../components.json)

[本層職責矩陣](README.md) · [跨層依賴](../../../docs/development/architecture.md) · [設計取捨](SPEC.md#設計決策)
