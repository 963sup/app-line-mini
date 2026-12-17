# shadcn

共用 UI 採用 Base Nova。登錄檔樣式、路徑別名和 CSS 變數設定以 [components.json](../../../components.json) 為準。從鎖檔分別核對 `shadcn` CLI 與元件實際匯入的套件（如 `@base-ui/react` 或 `@shadcn/react`）。Registry 原始碼下載後留在專案中，使用端以本地元件公開介面為準。

## 使用端組裝要求

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Need{"查本地展示與 registry，已有適用元件？"}
    Need -->|有| Use["以具名匯入組裝 JSX 與互動"]
    Need -->|需新增或替換| Check["查官方 Base Nova 來源與相依"]
    Check -->|適用| Use
    Need -->|語意容器等未涵蓋需求| HTML["使用原生 HTML"]
    Use --> A11y["驗證名稱、焦點、鍵盤與響應式行為"]
    HTML --> A11y
```

- **MUST** 新增或調整通用互動時先查本地 registry，實際以適用官方元件的具名匯入、JSX、props、slots、events、class 組裝；新增或替換時以 shadcn MCP 或官方 CLI view／dry-run 核對 Base Nova、來源及相依。
- **MUST NOT** 只仿造外觀或形式匯入、以自製同等互動原語取代適用元件、混用 Radix 版，或修改官方 registry 原始碼。業務行為留在 App；全域 token 在 app/styles。
- **MAY** 以原生 HTML 表達語意、容器與 registry 未涵蓋的合理需求；不為達成元件使用率而強迫無關組合。
- **MUST** 驗收實際匯入與 JSX 組合、受影響的可存取名稱、焦點、鍵盤及響應式行為；不以單純 import 次數判定。

## 全庫版型基準（Fork）

以 Repository Fork 的現行 UI 為視覺基準，其他功能頁沿用相同的排版語言，不複製其業務流程。

- 頁面以透明內容外框、清楚的標題層級和既有 Workspace Layout 呈現；語意 `section` 不自動加框。
- 實際功能區塊使用 `ui-panel`（12 px 內距）或 `ui-panel-spacious`（16 px 內距）；複合卡片沿用 shadcn Card，避免在頁面外框、分類與實際卡片上重複加框。
- 標題、表單欄位標籤、操作回饋由 `app/styles/globals.css` 提供低優先級基準；特殊文件、圖表、行事曆及資料表保留其內容需求。
- 表單沿用本地 Base Nova Button、Input、Textarea、NativeSelect 等具名元件；維持原生表單、可存取名稱、鍵盤及焦點契約。不在使用端重複設定既有控制項的邊框、圓角、背景或內距；只調整必要的排列、寬度與官方 variant／size。
- 清單沿用 `resource-list` 及 `resource-list-row`；只在明確需要的功能邊界建立區塊，不另建平行設計系統。連續記錄採單一清單容器與分隔列；獨立表單、設定群組及留言才使用個別 panel。
- 儲存庫一般操作以正式 Fork 入口的 Base Nova `variant="outline"`、`size="sm"` 為基準；操作連結使用 `buttonVariants` 保留連結語意。適合辨識的 Lucide 圖示搭配可存取文字，狀態型控制保留選取狀態；主要提交用 default，破壞性確認用 destructive，專用內容列、圖表與編輯器不強制套用按鈕尺寸。

- 一般頁面標題沿用全域響應式 h1 樣式，不重複指定字級；查詢失敗的重試按鈕沿用 Base Nova `outline`、`sm`。保留來源的重試行為、未確認結果與登入恢復差異。
- 清單空狀態沿用 `resource-list-empty` 或既有 Empty 元件；載入與操作結果依語意使用 status，錯誤使用 alert。Spinner 與已有 status 文字同時出現時避免重複朗讀。

## 操作規格

- 專案以 `pnpm exec shadcn mcp` 啟動 MCP。查詢與 CLI `view` 沿用專案 registry 與樣式。
- 需要引入元件時，先以 `pnpm exec shadcn add <元件> --dry-run` 看檔案和依賴變動，確認範圍後再以相同 CLI 加入。依共用 UI 規則保留既有元件，從使用端透過公開介面組合狀態與業務互動。
- 核對新增路徑、套件鎖檔及樣式來源。從實際畫面驗收鍵盤操作、焦點、可存取名稱、響應式樣式與適用狀態。

`../../../src/shadcn/AGENTS.md` · [本地元件導覽](../../../src/shadcn/README.md) · [MCP 設定](../../../.codex/config.toml) · [shadcn CLI](https://ui.shadcn.com/docs/cli) · [shadcn MCP](https://ui.shadcn.com/docs/mcp) · [版本鎖定](../../../pnpm-lock.yaml)
