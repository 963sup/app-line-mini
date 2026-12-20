# shadcn · UI 原語 · SPEC

## 使用需求

使用者能以鍵盤操作共用元件，並在不同功能頁面取得一致的焦點行為。 範圍見[本層責任](ARCHITECTURE.md)。

## 驗收案例

依[驗收指南](../../../docs/development/workflow/pnpm.md)選擇適用入口。

<a id="diagram-01"></a>

```mermaid
stateDiagram-v2
    TriggerFocused --> DialogOpen: Open the modal by keyboard and move focus inside
    DialogOpen --> DialogOpen: Tab cycles through interactive controls
    DialogOpen --> TriggerFocused: Escape dismisses if allowed. Restore focus only if the trigger still exists.
```

## 延伸驗證

在既有桌機與行動畫面檢查焦點可見性及窄螢幕溢位。

## 設計決策

保留 registry 元件的互動契約。業務文案、權限與操作回饋由 App 消費端組合，降低更新共用原語時影響其他畫面的風險。
