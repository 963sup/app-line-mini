# shadcn/ui 基礎層

提供無業務語意的 UI 原語、通用互動及 registry 支援。從下方具名入口查找元件、Hook 與工具。

## 目錄結構

| 位置                             | 內容                    |
| -------------------------------- | ----------------------- |
| [components/ui/](components/ui/) | 已安裝的 Base Nova 元件 |
| [hooks/](hooks/)                 | 響應式及程式碼呈現 Hook |
| [lib/](lib/)                     | 具名呈現工具            |

[components.json](../../components.json) 登記 registry、CSS 入口與 aliases。

## 職責矩陣

| 構件                                 | 所有權                                                 | 不負責                                 |
| ------------------------------------ | ------------------------------------------------------ | -------------------------------------- |
| components/ui/                       | 官方 registry 元件、通用視覺狀態、可存取互動與組合原語 | 產品文案、領域資料、資源授權、應用流程 |
| hooks/                               | 官方 registry 的通用 Hook、瀏覽器互動支援              | 來源 Feature 狀態、查詢、平台登入      |
| lib/                                 | 官方 registry 的通用工具及必要呈現支援                 | 業務服務、跨域資料處理                 |
| app/styles/globals.css（外部所有者） | 共用主題、CSS 變數與 Design Tokens                     | 不在 shadcn 重複定義全域主題           |

## 靜態依賴

依 [跨邊界依賴矩陣](../../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/verification/ast.md) 核對。從 [components.json](../../components.json) 的 alias 找元件與 registry 工具。全域 CSS 入口由 [App Styles](../app/styles/globals.css) 提供。

## 內部構件分類

| 構件                            | 安置原則                                           |
| ------------------------------- | -------------------------------------------------- |
| Primitive / Composite primitive | components/ui/；沿用官方 registry 的粒度與具名匯出 |
| Generic Hook                    | hooks/；沿用 registry 檔案                         |
| Registry utility                | lib/；沿用 registry 工具與 alias                   |
| 業務 UI、表單、查詢             | 來源 App Feature                                   |
| 跨域畫面及流程                  | App Widget / Workflow                              |
| 共用外框、頁面組合              | App Layout / Page                                  |
| 全域樣式及 Design Tokens        | app/styles/                                        |

官方 registry 的群組式原語（例如 Dialog、Field）維持原本組合契約，不拆分為自製 wrapper。不得因 UI 看似通用便將業務構件移入 shadcn。

## 程式安置決策樹

<a id="diagram-01"></a>

```mermaid
flowchart TD
  Q["新增或調整 UI"] --> A("含業務資料、政策或使用者旅程？")
  A -->|是| APP["依責任放 App；政策歸 Context"]
  A -->|否| B("全域主題或 CSS 變數？")
  B -->|是| ST["app/styles/globals.css"]
  B -->|否| C("已有本地 registry 構件？")
  C -->|是| USE["使用公開 props / slots / class"]
  C -->|否| D("官方 Base Nova registry 有所需構件？")
  D -->|是| CLI["依指南預覽 CLI 變更"]
  CLI --> CHECK["確認依賴、路徑、樣式後安裝並驗收"]
  D -->|否| OWNER["在實際消費者組合既有原語；不偽造 registry 元件"]
```

遵守 [shadcn 開發指南](../../docs/development/stack/shadcn.md)。先查本地構件與展示，再查官方 registry。需要新增時先以 pnpm exec shadcn add 的 --dry-run 預覽；不得覆寫或直接修改既有官方來源。新增、移除或改名時同步更新本 README 檔案樹及適用驗收。

## 公開入口

| 公開面                            | 使用方式                                    |
| --------------------------------- | ------------------------------------------- |
| components/ui/*.tsx               | 依 components.json alias 及本地具名匯出使用 |
| hooks/use-mobile.ts               | registry 的通用響應式 Hook                  |
| hooks/use-highlighted-code.ts     | registry 的程式碼呈現支援                   |
| lib/highlighter.tsx、lib/utils.ts | registry 具名呈現工具                       |
| lib/form-text.ts、lib/download.ts | 表單文字讀取、Blob 下載及物件網址釋放       |

保留 registry 的具名匯出及組合粒度，不新增根 barrel 或自製平行 UI API。實際元件參數及可存取語意以本地原始碼及適用 registry 文件為準。

## 命名規範

遵循 components.json、官方 registry 檔名、alias 與具名匯出；不自行改名或調整官方原始碼。使用端的自訂元件依 App 命名規範，以使用者可辨識能力命名，不以 registry 名稱掩蓋業務責任。

## 互動狀態與執行環境管理

| 狀態或行為                             | 所有者                        |
| -------------------------------------- | ----------------------------- |
| 通用展開、焦點、選取、鍵盤、可存取互動 | registry 原語與其公開控制介面 |
| 業務表單、草稿、資料查詢及異動         | App Feature                   |
| 跨域流程與恢復                         | App Workflow                  |
| 路由及共用外框                         | Routes / App Layout           |
| 權限及真實業務狀態                     | 來源 Context                  |

Shared React 構件需維持 SSR 與 Browser 相容；涉及 DOM、視窗或瀏覽器專屬能力時遵循既有客戶端生命週期。通用互動狀態不表示業務操作成功或取得權限。受控與非受控模式依原語契約使用，不新增全域業務 store。

## 應用層搭配套件

套件版本以 [鎖檔](../../pnpm-lock.yaml) 為準。TanStack 技能的探索與載入方式見 [Intent 指南](../../docs/development/stack/tanstack.md#intent)。以下是目前的使用入口與適用範圍。

| 工具               | 現有入口                                                                                                                                                   | 適用範圍                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| TanStack Table     | [Project Views](../app/features/project/views/project-table-view.tsx)                                                                                      | 有排序、展開、選取等列狀態的資料表。                   |
| TanStack Virtual   | [Issues](../app/features/repository/issue/repository-issues.tsx)、[Project Views](../app/features/project/views/project-table-view.tsx)                    | 實測大量列造成渲染成本時，限制掛載到 DOM 的列數。      |
| TanStack Form      | [Issue Templates](../app/features/repository/issue-template/issue-templates.tsx)                                                                           | 需要欄位錯誤、草稿狀態及跨欄位驗證的表單。             |
| TanStack Charts    | [Pulse](../app/features/repository/pulse/pulse-chart.tsx)                                                                                                  | 應用圖表的比例尺、標記與互動。                         |
| TanStack Ranger    | [Pulse](../app/features/repository/pulse/pulse-chart.tsx)                                                                                                  | 與圖表或其他檢視連動的區間控制。                       |
| TanStack Pacer     | [資源搜尋](../app/features/account/search/search-form.tsx)                                                                                                 | 高頻輸入觸發查詢或網址更新時的防抖與取消。             |
| TanStack Markdown  | [Repository Wiki](../app/features/repository/wiki/repository-wiki.tsx)                                                                                     | 依產品內容契約呈現 Markdown。                          |
| TanStack Hotkeys   | [資源搜尋](../app/features/account/search/search-form.tsx)                                                                                                 | 有明確範圍且可提示的應用快捷鍵。                       |
| TanStack Highlight | [Repository Wiki](../app/features/repository/wiki/repository-wiki.tsx)                                                                                     | 使用明確語言集合為 Markdown 圍欄及獨立程式碼區塊上色。 |
| Valibot            | [Issue Templates](../app/features/repository/issue-template/issue-templates.tsx)、[Follow RPC](../routes/functions/account/follow/set-follow.functions.ts) | 驗證表單和外部輸入的資料結構，業務規則仍由用例判定。   |

## 開發範例

| 需求                       | 安置                                                       |
| -------------------------- | ---------------------------------------------------------- |
| 通用 Button、Dialog、Field | components/ui/ 的既有具名原語                              |
| Issue 表單與提交錯誤       | App Feature，組合 Field、Input 等                          |
| 群組訊息或檔案證據呈現     | 來源 Feature / Widget，組合 Message、Attachment 等既有原語 |
| 共用導覽側欄               | App Layout 組合 Sidebar                                    |
| 全域顏色、主題與 token     | app/styles/globals.css                                     |
| 新增官方 registry 元件     | 依 CLI dry-run、components.json 及鎖檔驗收                 |

範例為責任定位，不宣告全部 registry 元件皆已被產品消費。不得直接修改官方元件、Hooks 或工具，包括整批格式化與自動修正。

## 驗收

從 [registry 指南](../../docs/development/stack/shadcn.md) 核對來源、檔名、具名匯出及 aliases。從受影響的使用頁驗證鍵盤、焦點、可存取名稱、桌面與行動版。調整全域樣式時取樣表單、提示、對話框和導覽。
