# Feature 開發導覽

## 路徑責任總覽

按能力組合操作、查詢與表單；跨能力旅程交給 Workflows。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["具名 Feature"]
    Root --> N1["Account／IAM · 身分與資格"]
    Root --> N2["Repository／Project · 資源與協作"]
    Root --> N3["Content／Finance／Points／Resource · 來源能力"]
    Root --> N4["Conversation／Interaction · 群組交互"]
    Root --> N5["Rich Menu／Geolocation · 平台能力"]
    Root --> N6["公開 Feature 入口 · UI、Hooks、Query Keys、Mutation"]
```

[現行架構 · 職責與驗收矩陣](../../../docs/development/architecture.md#職責與驗收矩陣)

- Feature 呈現來源能力 → 表單、草稿、查詢與異動；Feature 呈現來源能力 → 訂閱與快取語意；Feature 呈現來源能力 → Widget 跨域組合。
- Feature 呈現來源能力 → Workflow 編排旅程；Widget 跨域組合 → Page 安排頁面；Workflow 編排旅程 → Page 安排頁面。

| 位置                                     | 責任                                                   |
| ---------------------------------------- | ------------------------------------------------------ |
| `<context>/<capability>/`                | 來源資源或操作的 UI、Hook、Query、Mutation、View Model |
| `<context>/index.ts` 或具名子入口        | 供其他呈現構件使用的公開 API                           |
| `<context>/query-keys.ts`（既有者）      | 來源查詢鍵                                             |
| [rich-menu](rich-menu/)、[geolocation](geolocation/) | 具名平台呈現能力，不建立跨域業務分派                   |

已存在的 Feature 目錄不等同 Bounded Context；實際來源所有權依 [Domain Map](../../contexts/domain-map.md)。新功能先定位業務來源、選擇既有能力，再依 [操作契約](../../core/operation/README.md) 接入正式 RPC 或既有協定。資料流由來源契約與 Feature 到公開呈現入口；Workflow 可協調來源快取，但不擁有來源資料。

例如：Issue 互動歸 [repository/issue](repository/issue/)，專案收錄歸 [project/project-item](project/project-item/)，固定檔案版次歸 [content/file](content/file/)。跨域畫面組合移至 [widgets](../widgets/README.md)，多步驟工作移至 [workflows](../workflows/README.md)。

## 簽退旅程的 UI 分工

- [Repository](repository/) 的簽到、簽退與目前場次共用一次資格讀取。Activity 以同一份場次資料顯示清單或指定明細。
- [Finance](finance/) 將預算摘要、費率設定與異動歷程分開。審核操作從同一份查詢選取案件、呈現證據與提交決策。本人進度、歷史及審批各自按需載入。
- [Points](points/) 以已確認的帳本結果顯示餘額與交易，展開指定交易才查詢關聯簽退。[Repository 收件匣](repository/inbox/) 依日期或儲存庫分組，單筆通知自行處理狀態異動。簽退進度由收件匣頁面另外組合。

[App 安置與依賴](../README.md) · 作用域規則見 `AGENTS.md` · [UI 驗收](../../../docs/development/verification/ui-architecture.md)
